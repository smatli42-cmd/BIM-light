// AI scénář – nábytek na míru N1 (docs/navrh-nabytek-na-miru.md): jen JSON voláními skříň zády ke stěně
// místnosti z pomůcky korpus, kontrola dílců dotazem cabinet.list, změna materiálu dvířek (role), úprava
// jednoho dílce, nové rozměry pomůckou a smazání; N1b: dílec navíc, seznam dílců (cabinet.parts), smazání dílce;
// šikmina (připomínka 2026-12-11): ruční šikmina se zámkem, zaklopení v seznamu dílců, odemknutí;
// N2a: svislý řez skříní – section.elements vrátí skříň mezi proříznutými prvky.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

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

const P = 'navrh-nabytek N1';

describe(`AI scénář: ${P} / skříň na míru`, () => {
  it(`${P} / skříň ke stěně z korpusu, role a dílec, nové rozměry, smazání`, () => {
    const c = start();
    const [left] = room(c);
    const [id] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 2000 },
      width: 820,
      height: 1500,
      depth: 280,
      plinth: 80,
      shelves: 2,
      doors: 2,
      mark: 'A14',
    });
    let [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.mark).toBe('A14');
    expect(cab?.size).toEqual({ width: 820, height: 1500, depth: 280 });
    expect(cab?.boards.filter((b) => b.role === 'door').map((b) => b.hinge)).toEqual(['left', 'right']);
    expect(cab?.roles['door']?.material).toBe('LTD dub dekor');

    // Dvířka bílá (materiál role), jedna police fixní.
    const white = must(cab?.roles['carcass']?.material);
    const mats = c.ai.call<{ id: string; name: string }[]>('material.list');
    const whiteId = must(mats.find((m) => m.name === white)).id;
    c.ai.call('cabinet.setRole', { cabinetId: id, role: 'door', materialId: whiteId, decor: 'bílá' });
    const shelf = must(cab?.boards.find((b) => b.name === 'police 1'));
    c.ai.call('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, role: 'shelfFixed' });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.boards.find((b) => b.role === 'door')?.material).toBe(white);
    expect(cab?.boards.find((b) => b.id === shelf.id)?.role).toBe('shelfFixed');
    // Ruční úprava dílce z korpusu ho zamkne (navrh-editor-skrine 2.5); zrušení zámku ho vrátí korpusu.
    expect(cab?.boards.find((b) => b.id === shelf.id)?.locked).toBe(true);
    c.ai.call('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, locked: false });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.boards.find((b) => b.id === shelf.id)?.role).toBe('shelfAdjustable');

    // Širší skříň s jednokřídlými dvířky pomůckou korpus.
    c.ai.call('cabinet.setCorpus', { cabinetId: id, width: 600, doors: 1, hinge: 'right' });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.size.width).toBe(600);
    expect(cab?.boards.filter((b) => b.role === 'door').map((b) => b.hinge)).toEqual(['right']);

    c.ai.call('selection.delete', { cabinetIds: [id] });
    expect(c.ai.call<CabRow[]>('cabinet.list')).toEqual([]);
  });

  it(`${P}b / příčka navíc, seznam dílců, smazání dílce`, () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      width: 1000,
      height: 2000,
      depth: 600,
      plinth: 80,
      shelves: 2,
      doors: 2,
    });
    type Parts = { parts: { name: string; count: number; length: number; width: number }[] }[];
    const before = must(c.ai.call<Parts>('cabinet.parts', { cabinetId: id })[0]);
    expect(before.parts.find((p) => p.name === 'korpus' && p.count === 2)).toBeTruthy();
    // Svislá příčka uprostřed mezi dnem a stropem (bok 18, dno nad soklem 80).
    c.ai.call('cabinet.addBoard', {
      cabinetId: id,
      role: 'carcass',
      name: 'příčka',
      orientation: 'side',
      x: 491,
      y: 18,
      z: 98,
      length: 564,
      width: 1884,
    });
    let [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    const wall = must(cab?.boards.find((b) => b.name === 'příčka'));
    expect(wall.thickness).toBe(18);
    const after = must(c.ai.call<Parts>('cabinet.parts', { cabinetId: id })[0]);
    expect(after.parts.find((p) => p.name === 'příčka')).toMatchObject({
      count: 1,
      length: 564,
      width: 1884,
    });
    c.ai.call('cabinet.deleteBoards', { cabinetId: id, boardIds: [wall.id] });
    [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(cab?.boards.some((b) => b.name === 'příčka')).toBe(false);
  });

  it('připomínka 2026-12-27 / AI: sloučí jen vybrané přihrádky a smazanou příčkou zbylé dvě', () => {
    const c = start();
    const at = { storeyId: c.storeyId, point: { x: 0, y: 0 }, width: 2000, height: 2200, depth: 600 };
    const [cabinetId] = c.ai.call<string[]>('cabinet.create', { ...at, shelves: 0, doors: 0 });
    for (let i = 0; i < 2; i++) c.ai.call('cabinet.stepInside', { cabinetId, kind: 'divider' });
    const widths = () =>
      c.ai
        .call<{ spaces: { width: number }[] }>('cabinet.spaces', { cabinetId })
        .spaces.map((s) => Math.round(s.width));
    c.ai.call('cabinet.joinSpaces', { cabinetId, paths: [[0], [1]] });
    expect(widths()).toEqual([1303, 643]);
    const [cab] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId });
    const bar = must(cab?.boards.find((b) => b.name === 'příčka'));
    c.ai.call('cabinet.deleteBoards', { cabinetId, boardIds: [bar.id] });
    expect(widths()).toEqual([1964]);
  });

  it(`${P} / šikmina: ruční se zámkem, zaklopení v seznamu dílců, zpět ke střeše`, () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      width: 1000,
      height: 2000,
      depth: 600,
      doors: 2,
    });
    c.ai.call('cabinet.setSlope', { cabinetId: id, low: 'back', angle: 45, height: 1200 });
    type Slope = { slope: { manual: { low: string; angle: number } | null; cover: boolean; roof: unknown } };
    let [cab] = c.ai.call<Slope[]>('cabinet.list', { cabinetId: id });
    expect(cab?.slope.manual).toMatchObject({ low: 'back', angle: 45 });
    expect(cab?.slope.roof).toBeNull();
    type Parts = { parts: { name: string; length: number }[] }[];
    const parts = must(c.ai.call<Parts>('cabinet.parts', { cabinetId: id })[0]).parts;
    expect(parts.find((p) => p.name === 'zaklopení')?.length).toBe(1000);
    c.ai.call('cabinet.setSlope', { cabinetId: id, lock: false });
    [cab] = c.ai.call<Slope[]>('cabinet.list', { cabinetId: id });
    expect(cab?.slope.manual).toBeNull();
    const plain = must(c.ai.call<Parts>('cabinet.parts', { cabinetId: id })[0]).parts;
    expect(plain.some((p) => p.name === 'zaklopení')).toBe(false);
  });

  it(`${P} N2a / svislý řez skříní: skříň mezi proříznutými prvky, v pohledu za rovinou`, () => {
    const c = start();
    const [id] = c.ai.call<string[]>('cabinet.create', {
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      width: 820,
      height: 1500,
      depth: 280,
      shelves: 2,
      doors: 2,
    });
    const [cut] = c.ai.call<string[]>('section.create', {
      start: { x: 410, y: -1000 },
      end: { x: 410, y: 1000 },
      direction: 'left',
    });
    type Content = { cut: { elementId: string; category: string }[]; seen: { elementId: string }[] };
    const inCut = c.ai.call<Content>('section.elements', { sectionId: cut });
    expect(inCut.cut.find((r) => r.elementId === id)?.category).toBe('furniture');
    const [view] = c.ai.call<string[]>('section.create', {
      start: { x: -500, y: -1000 },
      end: { x: 1500, y: -1000 },
      direction: 'left',
      kind: 'elevation',
    });
    const front = c.ai.call<Content>('section.elements', { sectionId: view });
    expect(front.seen.some((r) => r.elementId === id)).toBe(true);
  });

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

  it('SK-1 / závěs z cabinet.create dojde do dvířek a cabinet.list i cabinet.get říkají totéž', () => {
    const c = start();
    const [left] = room(c);
    const [id] = c.ai.call<string[]>('cabinet.create', {
      wallId: left,
      point: { x: 200, y: 2000 },
      width: 450,
      height: 720,
      depth: 300,
      doors: 1,
      hinge: 'right',
    });
    const hingeOf = (row: CabRow | undefined) =>
      row?.boards.filter((b) => b.role === 'door').map((b) => b.hinge);
    const [a] = c.ai.call<CabRow[]>('cabinet.list', { cabinetId: id });
    expect(hingeOf(a)).toEqual(['right']);
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'left' });
    const [b] = c.ai.call<(CabRow & { corpus: { hinge?: string } | null })[]>('cabinet.list', {
      cabinetId: id,
    });
    expect(hingeOf(b)).toEqual(['left']);
    expect(b?.corpus?.hinge).toBe('left');
    // SK-3: cabinet.get = jedna skříň podle id, tvar jako položka cabinet.list.
    const got = c.ai.call<CabRow & { corpus: { hinge?: string } | null }>('cabinet.get', { cabinetId: id });
    expect(got).toEqual(b);
  });
});

describe('AI scénář: standard-skici-nabytek SK-2 / korpus bez čel v sestavě', () => {
  it('standard-skici-nabytek 7.2 pravidlo 2: skříň bez čel v sestavě má korpus v líci s korpusy sousedů', () => {
    const c = start();
    const mk = (x: number, doors: number) =>
      c.ai.call<string[]>('cabinet.create', {
        storeyId: c.storeyId,
        point: { x, y: 1000 },
        width: 600,
        height: 720,
        depth: 600,
        doors,
      })[0] as string;
    const [a, b, d] = [mk(0, 1), mk(600, 0), mk(1200, 1)];
    const [asm] = c.ai.call<string[]>('assembly.create', { memberIds: [a, b] });
    const front = (id: string) => {
      const row = c.ai.call<{
        position: { y: number };
        boards: { role: string; name: string; y?: number }[];
      }>('cabinet.get', { cabinetId: id });
      return row;
    };
    const depthOf = (id: string) =>
      c.ai.call<{ size: { depth: number } }>('cabinet.get', { cabinetId: id }).size;
    // Korpus skříně bez čel o tloušťku čela (18) kratší a posunutý dozadu: záda zůstala.
    expect(front(b).position.y).toBe(1018);
    expect(depthOf(b).depth).toBe(582);
    expect(front(a).position.y).toBe(1000);
    // Přidání další skříně bez čel: jen skříň, která stála v rovině sousedů, se zarovná; opakování nic nemění.
    const e = mk(1800, 0);
    c.ai.call('assembly.addMember', { assemblyId: asm, memberIds: [d, e] });
    expect(front(e).position.y).toBe(1018);
  });
});
