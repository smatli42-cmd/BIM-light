// AI scénář – přihrádky skříně (navrh-editor-skrine E2) jen JSON voláními: rozdělení, dvířka, police, šířky.
import { describe, expect, it } from 'vitest';
import { start } from './scenario-helpers.ts';

interface Board {
  id: string;
  role: string;
  name: string;
  hinge?: string;
  locked?: boolean;
  material: string | null;
  thickness: number;
}
interface CabRow {
  id: string;
  mark: string;
  angle: number;
  size: { width: number; height: number; depth: number };
  boards: Board[];
  roles: Record<string, { material: string | null }>;
}

describe('AI scénář: navrh-editor-skrine E2 / přihrádky', () => {
  it('navrh-editor-skrine E2 / AI: přihrádky – rozdělit svisle, dvířka a police v pravé, šířka levé, srovnat', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      width: 1000,
      height: 2000,
      depth: 600,
    });
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', hinge: 'right', shelves: 3 });
    c.ai.call('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 400 });
    type Sp = { spaces: { path: number[]; width: number; front: string; fixed: boolean }[] };
    let sp = c.ai.call<Sp>('cabinet.spaces', { cabinetId: id });
    expect(sp.spaces.map((x) => [x.path, x.width, x.front, x.fixed])).toEqual([
      [[0], 400, 'none', true],
      [[1], 1000 - 36 - 18 - 400, 'door', false],
    ]);
    const [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.boards.filter((b) => b.name === 'příčka')).toHaveLength(1);
    expect(cab?.boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(3);
    c.ai.call('cabinet.setSpaceSize', { cabinetId: id, path: [0], equal: true });
    sp = c.ai.call<Sp>('cabinet.spaces', { cabinetId: id });
    expect(sp.spaces[0]?.width).toBe(sp.spaces[1]?.width);
    // Připomínka uživatele 2026-12-11 / 5: levý sloupec čtyři zásuvky.
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 4 });
    const [withDrawers] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(withDrawers?.boards.filter((b) => b.role === 'drawerFront')).toHaveLength(4);
    // Připomínka 2: pravá dvířka vložená – mezi boky a příčkou se spárou.
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [1], overlay: 'inset' });
    const [inset] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    const door = inset?.boards.find((b) => b.role === 'door') as { x: number; length: number } | undefined;
    expect(door && door.x + door.length).toBe(1000 - 18 - 3);
    // Připomínka 3: řez editoru do levé přihrádky.
    c.ai.call('cabinet.setEditorCut', { cabinetId: id, at: 200 });
    const [cut] = c.ai.call<(CabRow & { editorCut?: number })[]>('cabinet.list', { cabinetId: id });
    expect(cut?.editorCut).toBe(200);
    // Připomínka 4: vlastní kóta na čele – výška soklu, AI ji přečte a smaže.
    const [dimId] = c.ai.call<string[]>('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
        { x: 0, y: 2000 },
      ],
      offset: -200,
    });
    const [withDim] = c.ai.call<(CabRow & { dims: { id: string }[] })[]>('cabinet.list', { cabinetId: id });
    expect(withDim?.dims.map((d) => d.id)).toEqual([dimId]);
    // Připomínka uživatele 2026-12-11 – 4: řetězová kóta jde odsunout daleko mimo skříň.
    c.ai.call('cabinet.setDim', { cabinetId: id, dimId, offset: -1500 });
    c.ai.call('cabinet.deleteDims', { cabinetId: id, dimIds: [dimId] });
    // Připomínka uživatele (kóty 5): automatické kóty – AI je najde, smaže a obnoví (jen hlavní: hloubka v řezu).
    const auto = () =>
      c.ai.call<{ key: string; value: number }[]>('cabinet.autoDims', { cabinetId: id, view: 'section' });
    const first = auto()[0]!;
    c.ai.call('cabinet.hideAutoDims', { cabinetId: id, keys: [first.key] });
    expect(auto().some((d) => d.key === first.key)).toBe(false);
    c.ai.call('cabinet.resetAutoDims', { cabinetId: id });
    expect(auto().some((d) => d.key === first.key)).toBe(true);
    // Připomínky uživatele 6, 7: sokl předsazený a zdvojená příčka (dvě skříně v jednom korpusu).
    c.ai.call('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    c.ai.call('cabinet.doubleBar', { cabinetId: id, path: [], double: true });
    const [dbl] = c.ai.call<{ corpus: { plinthStyle?: string }; boards: { name: string }[] }[]>(
      'cabinet.list',
      {
        cabinetId: id,
      },
    );
    expect(dbl?.corpus.plinthStyle).toBe('flush');
    expect(dbl?.boards.filter((b) => b.name.startsWith('příčka')).length).toBe(2);
    c.ai.call('cabinet.doubleBar', { cabinetId: id, path: [], double: false });
    // Připomínka uživatele 2026-12-11 – 3: smazaná záda přežijí přestavbu, Obnovit smazané dílce je vrátí.
    const backs = () =>
      c.ai
        .call<{ boards: { id: string; role: string }[] }[]>('cabinet.list', { cabinetId: id })[0]!
        .boards.filter((b) => b.role === 'back');
    c.ai.call('cabinet.deleteBoards', { cabinetId: id, boardIds: backs().map((b) => b.id) });
    c.ai.call('cabinet.setCorpus', { cabinetId: id, width: 1210 });
    expect(backs()).toHaveLength(0);
    c.ai.call('cabinet.restoreBoards', { cabinetId: id });
    expect(backs().length).toBeGreaterThan(0);
    // Připomínka uživatele 2026-12-11 – 2: uložit do knihovny skříní a vložit z ní.
    const [typeId] = c.ai.call<string[]>('cabinetType.save', { cabinetId: id, name: 'Kuchyň spodní' });
    const lib = c.ai.call<{ id: string; name: string }[]>('cabinetType.list', {});
    expect(lib.map((t) => t.name)).toContain('Kuchyň spodní');
    const placed = c.ai.call<string[]>('cabinetType.place', {
      typeId,
      storeyId: c.storeyId,
      point: { x: 9000, y: 0 },
    });
    expect(placed).toHaveLength(1);
    // E3: madlo na dvířka pravé přihrádky – AI ho najde v seznamu kování.
    c.ai.call('cabinet.setSpace', {
      cabinetId: id,
      path: [1],
      handle: { template: 'handleBar', params: { length: 128 } },
    });
    const [parts] = c.ai.call<{ fittings: { name: string; count: number }[] }[]>('cabinet.parts', {
      cabinetId: id,
    });
    expect(parts?.fittings).toContainEqual({
      name: 'Madlo rozteč 128 mm',
      kind: 'bar',
      length: 128,
      count: 1,
    });
    // J5 (navrh-jednotny-predmet): úchytka je typ předmětu – AI ho přečte z cabinet.parts, zkopíruje jako
    // „Madlo nerez“ s jinou roztečí a nastaví ho přihrádce; kování má pak vlastní řádek.
    const [withType] = c.ai.call<{ handles: { typeId: string | null }[] }[]>('cabinet.parts', {
      cabinetId: id,
    });
    const barType = withType?.handles[0]?.typeId as string;
    const [steel] = c.ai.call<string[]>('itemType.duplicate', { typeId: barType, name: 'Madlo nerez' });
    c.ai.call('itemType.update', { typeId: steel, params: { length: 192 } });
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [1], handle: { typeId: steel } });
    const [steelParts] = c.ai.call<{ fittings: { name: string }[] }[]>('cabinet.parts', { cabinetId: id });
    expect(steelParts?.fittings.map((x) => x.name)).toContain('Madlo nerez');
    // Připomínka uživatele (police 2): nastavitelné police leží na kolících – kování je vypíše.
    expect(parts?.fittings.some((x) => x.name.startsWith('Kolík police'))).toBe(true);
    // E3: šatní tyč v levé přihrádce – v přihrádkách i v kování.
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [0], rail: true });
    const withRail = c.ai.call<{ spaces: { rails: unknown[] }[] }>('cabinet.spaces', { cabinetId: id });
    expect(withRail.spaces[0]?.rails).toHaveLength(1);
    // E3: dekor – čela ořech, celá skříň pak antracit.
    c.ai.call('cabinet.paint', { cabinetId: id, decor: 'ltd-walnut', target: 'fronts' });
    const [painted] = c.ai.call<{ roles: Record<string, { decor: string }> }[]>('cabinet.list', {
      cabinetId: id,
    });
    expect([painted?.roles['door']?.decor, painted?.roles['carcass']?.decor]).toEqual(['ořech', 'bílá']);
    // E3: šablona – kuchyňská spodní (zásuvka nahoře, dvířka dole), AI přečte přihrádky.
    c.ai.call('cabinet.fromTemplate', { cabinetId: id, template: 'kitchen-base' });
    const kitchen = c.ai.call<{ spaces: { front: string }[] }>('cabinet.spaces', { cabinetId: id });
    expect(kitchen.spaces.map((x) => x.front)).toEqual(['drawers', 'door']);
    // E3: legenda dílců jako výkaz (zdroj cabinet-parts) – AI ji založí a přečte.
    const [legend] = c.ai.call<string[]>('schedule.create', {
      source: 'cabinet-parts',
      name: 'Legenda dílců nábytku',
      fields: ['mark', 'group', 'legend', 'count'],
      groupBy: ['mark', 'group', 'legend'],
      itemize: false,
    });
    const table = c.ai.call<{ rows: { cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId: legend,
    });
    expect(table.rows.some((r) => r.cells['group'] === '2 dvířka a čela')).toBe(true);
  });
});
