// AI scénář okna a dveře (etapa 4, katalog okna-dveře 27): šablony, vložení do stěny, typ a jeho členění,
// ostění, záměna typu, obrácení, výpis oken a dveří – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  mark: string;
  width: number;
  operation: string;
  instances: number;
  panels: { path: number[]; op: string }[];
}
interface WinRow {
  id: string;
  mark: string;
  width: number;
  sill: number;
  hand: string;
  frameDepth: number;
}
interface Table {
  rows: { kind: string; cells: Record<string, unknown> }[];
}

describe('AI scénář: okna a dveře', () => {
  it('maketa-editor-typu / 5.5: trojdílné okno, velikost jednoho dílu a převzaté členění stejnými příkazy jako myší', () => {
    const c = start();
    const [a, b] = ['okno-1k', 'okno-2k'].map((template) =>
      must(c.ai.call<string[]>('windowType.create', { template })[0]),
    ) as [string, string];
    c.ai.call('windowType.update', { typeId: a, width: 1800 });
    c.ai.call('windowType.splitPanel', { typeId: a, path: [], dir: 'cols', at: 500 });
    c.ai.call('windowType.splitPanel', { typeId: a, path: [1], dir: 'cols' });
    const sizes = (path: number[]) => {
      let n = must(c.ai.model().windowTypes[a]).grid;
      for (const i of path) n = must(n.kind === 'split' ? n.children[i] : undefined);
      return n.kind === 'split' ? n.sizes : null;
    };
    // Řada: další sloupek přidá díl vedle, ne díl v dílu; zrušení jednoho dílu nechá ostatní.
    const row = { typeId: b, path: [1], dir: 'cols', inRow: true };
    c.ai.call('windowType.update', { typeId: b, width: 1800 });
    c.ai.call('windowType.resetGrid', { typeId: b });
    c.ai.call('windowType.splitPanel', { ...row, path: [] });
    c.ai.call('windowType.splitPanel', { ...row, at: 300 });
    const parts = () => {
      const g = must(c.ai.model().windowTypes[b]).grid;
      return g.kind === 'split' ? g.children.map((x) => x.kind) : [];
    };
    expect(parts()).toEqual(['panel', 'panel', 'panel']);
    expect(c.ai.raw('windowType.splitPanel', { ...row, at: 20 }).error?.message).toMatch(/aspoň 50 mm/);
    c.ai.call('windowType.mergePanel', { typeId: b, path: [1], part: true });
    expect(parts()).toEqual(['panel', 'panel']);
    // Jeden díl na míru (přepis kóty): druhý „zbytek“ se dopočte, i když byl zadaný ten první.
    c.ai.call('windowType.setSplit', { typeId: a, path: [], part: { index: 1, size: 1000 } });
    expect(sizes([])).toEqual([null, 1000]);
    c.ai.call('windowType.setSplit', { typeId: a, path: [], part: { index: 1, size: null } });
    expect(sizes([])).toEqual([null, null]);
    const bad = c.ai.raw('windowType.setSplit', { typeId: a, path: [], part: { index: 0, size: 5000 } });
    expect(bad.error?.message).toMatch(/50 až \d+ mm/);
    c.ai.call('windowType.copyGrid', { typeId: b, fromTypeId: a });
    expect(must(c.ai.model().windowTypes[b]).grid).toEqual(must(c.ai.model().windowTypes[a]).grid);
    c.ai.call('windowType.resetGrid', { typeId: b });
    expect(must(c.ai.model().windowTypes[b]).grid.kind).toBe('panel');
  });

  it('šablona → okno ve stěně, úprava typu a členění, dveře, výpis oken a výpis dveří', () => {
    const c = start();
    const walls = room(c);
    const tpls = c.ai.call<{ key: string }[]>('windowTemplate.list');
    expect(tpls.map((t) => t.key)).toEqual(
      expect.arrayContaining(['okno-1k', 'okno-francouzske', 'dvere-2k']),
    );

    const [win] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[1]),
      template: 'okno-1k',
      center: { x: 3000, y: 4000 },
    });
    const types = () => c.ai.call<TypeRow[]>('windowType.list');
    const o1 = must(types()[0]);
    expect(o1).toMatchObject({ mark: 'O1', width: 900, operation: '1 pole: otvíravě-sklopné', instances: 1 });

    // Širší okno se sloupkem: levé pole pevné.
    c.ai.call('windowType.update', { typeId: o1.id, width: 1500, name: 'Okno 1500' });
    c.ai.call('windowType.splitPanel', { typeId: o1.id, path: [], dir: 'cols' });
    c.ai.call('windowType.setPanel', { typeId: o1.id, path: [0], op: 'fixed' });
    expect(must(types()[0]).operation).toBe('2 pole: pevné, otvíravě-sklopné');
    const list = () => c.ai.call<WinRow[]>('window.list', { storeyId: c.storeyId });
    expect(must(list()[0])).toMatchObject({ id: win, mark: 'O1', width: 1500, sill: 900, frameDepth: 125 });

    // Osazení k vnějšímu líci se zalomeným ostěním (ozub do stěny).
    c.ai.call('windowType.update', {
      typeId: o1.id,
      placement: { ref: 'exterior', offset: 60 },
      reveals: { exterior: { kind: 'rebate', width: 50, depth: 60 } },
    });
    expect(must(list()[0]).frameDepth).toBe(60);

    // Dveře v levé stěně, pak obrátit na pravé.
    const [door] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[0]),
      template: 'dvere-1k',
      offset: 1000,
    });
    const hand = () => must(list().find((r) => r.id === door)).hand;
    const before = hand();
    c.ai.call('opening.flipFill', { openingIds: [door], hand: true });
    // Kování (doplněk uživatele 2026-11-29): vložka FAB místo obyčejného zámku.
    const d1 = must(
      c.ai.call<(TypeRow & { hardwareText: string })[]>('windowType.list', { kind: 'door' })[0],
    );
    c.ai.call('windowType.update', { typeId: d1.id, hardware: { lock: 'cylinder' } });
    const kov = must(
      c.ai.call<{ hardwareText: string }[]>('windowType.list', { kind: 'door' })[0],
    ).hardwareText;
    expect(kov).toBe('klika–klika, rozeta, vložka FAB, 2 závěsy');
    expect(hand()).not.toBe(before);

    const defs = c.ai.call<{ id: string; source: string }[]>('schedule.list');
    const items = (source: string) => {
      const def = must(defs.find((d) => d.source === source));
      return c.ai
        .call<Table>('schedule.table', { scheduleId: def.id })
        .rows.filter((r) => r.kind === 'item')
        .map((r) => [r.cells['mark'], r.cells['count'], r.cells['size']]);
    };
    // Okna a dveře mají od 2026-12-26 každé svůj výpis.
    expect(items('windows')).toEqual([['O1', 1, '1500 × 1200']]);
    expect(items('doors')).toEqual([['D1', 1, '900 × 1970']]);
  });

  it('připomínky 2026-11-30: název otvoru (Okno / Dveře) a okno v obloukové stěně s rovnoběžným ostěním', () => {
    const c = start();
    const [arc] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'arc', start: { x: 3000, y: 0 }, end: { x: -3000, y: 0 }, bulge: 1 },
    });
    const [win] = c.ai.call<string[]>('window.place', {
      wallId: must(arc),
      template: 'okno-2k',
      offset: 3000,
    });
    c.ai.call('opening.update', { openingIds: [win], jambs: 'parallel' });
    const rows = c.ai.call<{ id: string; name: string; jambs?: string }[]>('opening.list', {});
    expect(must(rows.find((r) => r.id === win))).toMatchObject({ name: 'Okno', jambs: 'parallel' });
    c.ai.call('opening.update', { openingIds: [win], jambs: 'radial' });
    expect(must(c.ai.call<{ jambs?: string }[]>('opening.list', {})[0]).jambs).toBeUndefined();
    // Tvar parapetu v oblouku: výchozí podle stěny, vnější přepnout na rovný.
    type Row = { id: string; sillShape?: { inner: string; outer: string } };
    expect(must(c.ai.call<Row[]>('window.list', {})[0]).sillShape).toEqual({ inner: 'wall', outer: 'wall' });
    c.ai.call('opening.setSillShape', { openingIds: [win], outer: 'straight' });
    expect(must(c.ai.call<Row[]>('window.list', {})[0]).sillShape).toEqual({
      inner: 'wall',
      outer: 'straight',
    });
  });

  it('akceptační list Značky oken 3, 6, 7: šipky přehození, štulp a bezrámové okno jen voláními nástrojů', () => {
    const c = start();
    const walls = room(c);
    const [win, typeId] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[1]),
      template: 'okno-1k',
      center: { x: 3000, y: 4000 },
    });
    type Row = { id: string; openSide: string; mirror: boolean; hand: string };
    const row = () => must(c.ai.call<Row[]>('window.list', {}).find((r) => r.id === win));
    const start0 = row();
    // Šipka vně / uvnitř = opening.flipFill side, šipka levé / pravé = opening.flipFill hand.
    c.ai.call('opening.flipFill', { openingIds: [win], side: true });
    expect(row()).toMatchObject({ openSide: start0.openSide === 'ref' ? 'opp' : 'ref', mirror: false });
    c.ai.call('opening.flipFill', { openingIds: [win], hand: true });
    expect(row().mirror).toBe(true);
    expect(row().hand).not.toBe(start0.hand);
    // Dvoukřídlé bez sloupku (štulp): rozdělit pole se sloupkem šířky 0.
    c.ai.call('windowType.update', { typeId, width: 1500 });
    c.ai.call('windowType.splitPanel', { typeId, path: [], dir: 'cols', bar: 0 });
    type T = { id: string; grid: { bar: number | null }; frameless: boolean };
    const type = () => must(c.ai.call<T[]>('windowType.list').find((t) => t.id === typeId));
    expect(type().grid.bar).toBe(0);
    // Bezrámové okno.
    expect(type().frameless).toBe(false);
    c.ai.call('windowType.update', { typeId, frameless: true });
    expect(type().frameless).toBe(true);
    // Přesah parapetu do stran vnější a vnitřní zvlášť (připomínka uživatele 2026-12-10).
    type Sills = { sills: { inner: { side: number }; outer: { side: number } } };
    const sills = () => (type() as unknown as Sills).sills;
    expect(sills().outer.side).toBe(20);
    c.ai.call('windowType.update', { typeId, sills: { outer: { side: 80 }, inner: { side: 0 } } });
    expect(sills()).toMatchObject({ outer: { side: 80 }, inner: { side: 0 } });
    // Ostění: přepnutí na zalomené bez rozměrů dá výchozí ozub 50 od líce až k rámu (připomínka 2026-12-10).
    c.ai.call('windowType.update', { typeId, frameless: false, reveals: { exterior: { kind: 'rebate' } } });
    type R = { reveals: { exterior: { kind: string; width: number; depth: number } } };
    expect((type() as unknown as R).reveals.exterior).toMatchObject({ kind: 'rebate', width: 50, depth: 0 });
    // Nesymetrické dvoukřídlé okno (připomínka uživatele 2026-12-10): šířka levého křídla 500, pravé zbytek.
    c.ai.call('windowType.setSplit', { typeId, path: [], sizes: [500, null] });
    type P = { panels: { path: number[]; width: number }[] };
    const widths = () => (type() as unknown as P).panels.map((p) => p.width);
    expect(widths()).toEqual([500, 1500 - 2 * 50 - 500]);
  });
});
