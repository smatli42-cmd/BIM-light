// Označení po druzích (docs/STAV-interier.md, „Označení po druzích“; rozhodnutí uživatele 2026-12-22
// „Stejné skříně budou mít stejnou popisku“): akceptační list 1–6 a sestavy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allFurnitureFacts, linkedLabelText, sameTypeIds } from './index.ts';

const P = 'STAV-interier Označení po druzích';
const cab = (f: Fixture, x: number, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, 300),
    ...{ width: 800, height: 2000, depth: 600, doors: 1 },
    ...extra,
  })[0] as Id;
const mark = (f: Fixture, id: Id) => f.model.cabinets[id]?.mark;
const marks = (f: Fixture) => Object.values(f.model.cabinets).map((c) => c.mark);

/** Tři stejné skříně vedle sebe. */
function three() {
  const f = fixture();
  const ids = [cab(f, 0), cab(f, 1000), cab(f, 2000)] as const;
  return { f, ids };
}

describe(P, () => {
  it(`${P} 1: tři stejné skříně mají A01 a jejich popisky ukazují A01`, () => {
    const { f, ids } = three();
    expect(marks(f)).toEqual(['A01', 'A01', 'A01']);
    const labels = f.run('label.addAll', { storeyId: f.storeyId });
    expect(labels).toHaveLength(3);
    for (const id of ids) expect(linkedLabelText(f.model, { elementId: id })).toBe('A01');
    expect(sameTypeIds(f.model, ids[0])).toEqual([...ids]);
  });

  it(`${P} 2: nový výpis nábytku sečte stejné skříně do řádku A01 … 3 ks, i s jiným názvem`, () => {
    const { f, ids } = three();
    cab(f, 4000, { width: 600 });
    f.run('cabinet.update', { cabinetId: ids[1], name: 'Druhá skříň' });
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const t = computeSchedule(f.model, f.model.schedules[id as Id]!);
    const rows = t.rows.filter((r) => r.kind === 'item').map((r) => r.cells);
    expect(rows.map((r) => [r.mark, r.name, r.count])).toEqual([
      ['A01', 'Skříň', 3],
      ['A02', 'Skříň', 1],
    ]);
    expect(t.rows.at(-1)).toMatchObject({ kind: 'total', cells: { count: 4 } });
  });

  it(`${P} 3: kopie, kopie na jiné podlaží a duplikace podlaží si nechají A01`, () => {
    const f = fixture();
    const a = cab(f, 0);
    f.run('selection.copy', { cabinetIds: [a], vector: { x: 0, y: 3000 } });
    expect(marks(f)).toEqual(['A01', 'A01']);
    f.run('storey.duplicate', { storeyId: f.storeyId });
    expect(marks(f)).toEqual(['A01', 'A01', 'A01', 'A01']);
  });

  it(`${P} 4: úprava jednoho kusu dostane nejmenší volné číslo, shoda s jinou skříní převezme její`, () => {
    const { f, ids } = three();
    const [a, b, c] = ids;
    const other = cab(f, 4000, { width: 600 });
    expect(mark(f, other)).toBe('A02');
    f.run('cabinet.setCorpus', { cabinetId: a, width: 900 });
    expect([mark(f, a), mark(f, b), mark(f, c)]).toEqual(['A03', 'A01', 'A01']);
    // Šířka 600 = stejná skříň jako A02, i když vznikla úpravou (jiná id dílců).
    f.run('cabinet.setCorpus', { cabinetId: a, width: 600 });
    expect(mark(f, a)).toBe('A02');
    f.run('cabinet.setCorpus', { cabinetId: a, width: 800 });
    expect(marks(f)).toEqual(['A01', 'A01', 'A01', 'A02']);
    // Přihrádky (police navíc) jsou také jiná skříň; jediná svého druhu si při další úpravě číslo nechá.
    f.run('cabinet.setSpace', { cabinetId: b, path: [], shelves: 3 });
    expect(mark(f, b)).toBe('A03');
    f.run('cabinet.setSpace', { cabinetId: b, path: [], shelves: 4 });
    expect(mark(f, b)).toBe('A03');
    f.editor.undo();
    f.editor.undo();
    expect(mark(f, b)).toBe('A01');
  });

  it(`${P} 4: jiný dekor dvířek skříň odliší, návrat ji vrátí do skupiny`, () => {
    const { f, ids } = three();
    const [a] = ids;
    const was = f.model.cabinets[a]!.roles.door.decor;
    f.run('cabinet.setRole', { cabinetId: a, role: 'door', decor: 'šedá' });
    expect(mark(f, a)).toBe('A02');
    f.run('cabinet.setRole', { cabinetId: a, role: 'door', decor: was });
    expect(mark(f, a)).toBe('A01');
  });

  it(`${P} 5: ruční přepis změní celou skupinu jedním krokem Zpět; cizí označení odmítne`, () => {
    const { f, ids } = three();
    const other = cab(f, 4000, { width: 600 });
    f.run('furniture.setMark', { elementId: ids[1], mark: 'A12' });
    expect(marks(f)).toEqual(['A12', 'A12', 'A12', 'A02']);
    f.editor.undo();
    expect(marks(f)).toEqual(['A01', 'A01', 'A01', 'A02']);
    f.run('cabinet.update', { cabinetId: ids[2], mark: 'B07' });
    expect(marks(f)).toEqual(['B07', 'B07', 'B07', 'A02']);
    expect(() => f.run('furniture.setMark', { elementId: other, mark: 'b07' })).toThrow(/už má/);
    // Totéž označení znovu projde (pole v info boxu), další stejná skříň ho převezme.
    f.run('furniture.setMark', { elementId: ids[0], mark: 'B07' });
    expect(mark(f, cab(f, 6000))).toBe('B07');
    // Prázdné = automaticky, zase celá skupina.
    f.run('cabinet.update', { cabinetId: ids[0], mark: '' });
    expect(new Set(ids.map((id) => mark(f, id)))).toEqual(new Set(['A01']));
  });

  it(`${P} 6: poloha, natočení, výška, podlaží a název shodu nemění; zrcadlená levá / pravá je jiná`, () => {
    const { f, ids } = three();
    const [a, b, c] = ids;
    f.run('cabinet.update', { cabinetId: a, position: vec(50, 5000), angle: 37, elevation: 300, name: 'X' });
    f.run('cabinet.update', { cabinetId: b, status: 'existing' });
    expect(marks(f)).toEqual(['A01', 'A01', 'A01']);
    const mirror = { a: vec(0, 0), b: vec(0, 1000) };
    f.run('selection.transform', { cabinetIds: [c], mirror });
    expect(mark(f, c)).toBe('A02');
    f.run('selection.transform', { cabinetIds: [c], mirror });
    expect(mark(f, c)).toBe('A01');
  });

  it(`${P} 6: souměrná skříň (dvoukřídlá) je po zrcadlení stejná`, () => {
    const f = fixture();
    const a = cab(f, 0, { doors: 2 });
    const b = cab(f, 1000, { doors: 2 });
    f.run('selection.transform', {
      cabinetIds: [b],
      mirror: { a: vec(0, 0), b: vec(0, 1000) },
    });
    expect([mark(f, a), mark(f, b)]).toEqual(['A01', 'A01']);
  });

  it(`${P} 1, 3: skříň s výřezem od dřezu v dílci a její kopie i stejná nová mají stejné označení`, () => {
    const f = fixture();
    const base = { width: 600, height: 870, depth: 600, plinth: 100 };
    const withSink = (x: number) => {
      const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(x, 0), ...base });
      const board = f.model.cabinets[id!]!.boards.find((b) => b.gen === 'top')!;
      const host = { board: [id, board.id] };
      const at = { storeyId: f.storeyId, point: vec(x + 300, 540) };
      const mount = { kind: 'face', side: 'top', host };
      const [sink] = f.run('item.place', { template: 'sink', ...at, mount });
      return { id: id as Id, sink: sink as Id };
    };
    const a = withSink(0);
    const cut = f.model.cabinets[a.id]!.boards.flatMap((b) => b.cutouts ?? []);
    expect(cut.map((x) => x.source)).toEqual([a.sink]);
    f.run('selection.copy', { cabinetIds: [a.id], itemIds: [a.sink], vector: { x: 0, y: 4000 } });
    withSink(3000);
    expect(marks(f)).toEqual(['A01', 'A01', 'A01']);
  });

  it(`${P} 2: bouraná a nová stejná skříň mají ve výpisu každá svůj řádek`, () => {
    const { f, ids } = three();
    f.run('cabinet.update', { cabinetId: ids[1], status: 'demolished' });
    // I s bouranými (nový výkaz je sám nepočítá, návrhy 12-30 / B1).
    const filter = { statuses: [] };
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku', filter });
    const rows = computeSchedule(f.model, f.model.schedules[id as Id]!).rows;
    const counts = rows.filter((r) => r.kind === 'item').map((r) => [r.cells.mark, r.cells.count]);
    expect(counts.sort()).toEqual([
      ['A01', 1],
      ['A01', 2],
    ]);
  });

  it(`${P} / Rozhodl Code 1: skříň seříznutá střechou je jiná než stejná skříň mimo šikminu`, () => {
    const f = fixture();
    f.editor.load(buildSample(findSample('nabytek')!, sequentialIds()));
    const cut = Object.values(f.model.cabinets).find((c) => c.mark === 'A12')!;
    const far = { x: 50000, y: 50000 };
    const [free] = f.run('selection.copy', { cabinetIds: [cut.id], vector: far });
    expect(mark(f, cut.id)).toBe('A12');
    expect(mark(f, free!)).toBe('A01');
    f.run('selection.move', { cabinetIds: [cut.id], vector: far });
    expect(mark(f, cut.id)).toBe('A01');
  });

  it(`${P}: přečíslování dá stejným skříním jedno číslo a sestavu zařadí do řady`, () => {
    const { f, ids } = three();
    const m1 = cab(f, 5000, { width: 500 });
    const m2 = cab(f, 5500, { width: 400 });
    const [as] = f.run('assembly.create', { memberIds: [m1, m2] });
    const last = cab(f, 8000, { width: 700 });
    f.run('furniture.renumberMarks', { kind: 'cabinet', order: 'position', start: 1 });
    const used = [mark(f, ids[0]), mark(f, last), f.model.furnitureAssemblies[as as Id]!.mark];
    expect(new Set(ids.map((id) => mark(f, id))).size).toBe(1);
    expect(used).toEqual(['A01', 'A03', 'A02']);
    expect(() => f.run('furniture.setMark', { elementId: last, mark: 'A02' })).toThrow(/už má/);
  });
});

describe(`${P}: sestavy`, () => {
  /** Linka 600 + 600 + 800 se společným soklem. */
  function line() {
    const f = fixture();
    const box = { height: 720, depth: 560, elevation: 100, doors: 1 };
    const ids = [
      cab(f, 0, { ...box, width: 600 }),
      cab(f, 600, { ...box, width: 800 }),
      cab(f, 1400, { ...box, width: 600 }),
    ];
    const [as] = f.run('assembly.create', { memberIds: ids, name: 'Linka' });
    f.run('assembly.addSharedPart', { assemblyId: as, kind: 'plinth' });
    return { f, ids, as: as as Id };
  }

  it(`${P}: stejné kusy sestavy mají stejné podřízené označení, společný díl je S1`, () => {
    const { f, ids, as } = line();
    const a = f.model.furnitureAssemblies[as]!.mark;
    expect(ids.map((id) => mark(f, id))).toEqual([`${a}.1`, `${a}.2`, `${a}.1`]);
    expect(marks(f)).toContain(`${a}.S1`);
    expect(sameTypeIds(f.model, ids[0]!)).toEqual([ids[0], ids[2]]);
  });

  it(`${P}: kopie sestavy má stejné označení i společné díly; úprava kopie ji odliší`, () => {
    const { f, as } = line();
    const a = f.model.furnitureAssemblies[as]!;
    const all = Object.keys(f.model.cabinets);
    f.run('selection.copy', { cabinetIds: all, vector: { x: 0, y: 4000 } });
    const list = () => Object.values(f.model.furnitureAssemblies);
    expect(list().map((x) => x.mark)).toEqual([a.mark, a.mark]);
    const copy = list()[1]!;
    expect(marks(f).filter((x) => x === `${a.mark}.S1`)).toHaveLength(2);
    const [id] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const rows = computeSchedule(f.model, f.model.schedules[id as Id]!).rows.map((r) => r.cells);
    expect(rows.filter((r) => r.mark).map((r) => [r.mark, r.count])).toEqual([
      [a.mark, undefined],
      [`${a.mark}.1`, 4],
      [`${a.mark}.2`, 2],
      [`${a.mark}.S1`, 2],
    ]);
    f.run('cabinet.setCorpus', { cabinetId: copy.memberIds[1], height: 800 });
    expect(list()[0]!.mark).toBe(a.mark);
    expect(list()[1]!.mark).not.toBe(a.mark);
    expect(marks(f)).toContain(`${list()[1]!.mark}.S1`);
  });

  it(`${P}: rozpuštěná sestava – stejné skříně dostanou jedno volné označení`, () => {
    const { f, ids, as } = line();
    f.run('assembly.dissolve', { assemblyId: as });
    expect(ids.map((id) => mark(f, id))).toEqual(['A01', 'A02', 'A01']);
    expect(allFurnitureFacts(f.model).map((x) => x.mark)).toEqual(['A01', 'A02', 'A01']);
  });
});
