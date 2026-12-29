// Doplňky stolu jako předměty (navrh-jednotny-predmet, etapa J3; akceptační list v docs/STAV-predmet.md).
import { describe, expect, it } from 'vitest';
import type { Cabinet } from '../cabinet/types.ts';
import { cabinetFittings } from '../cabinet/handles.ts';
import { editorElementIds } from '../cabinet/editor-view.ts';
import { tableAccessories } from '../cabinet/item-fittings.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const query = <T>(f: Fixture, name: string, p: object): T => {
  const r = f.editor.query(name, p);
  if (!r.ok) throw new Error(name);
  return r.data as T;
};
import { typeIfcClass } from './functions.ts';
import { faceOf } from './mount-types.ts';
import { TEMPLATES } from './templates/index.ts';

const N = 'navrh-jednotny-predmet J3';

/** Stůl 1 600 × 800 × 750 v (0, 0) natočený 0° – soustava stolu = půdorys. */
function desk(f: Fixture) {
  const id = f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  })[0]!;
  const c = () => f.model.cabinets[id] as Cabinet;
  const top = () => c().boards.find((b) => b.gen === 'table:top')!;
  return { id, c, top };
}

/** Kus ze šablony se středem (x, y) v půdorysu (bod = střed zadní hrany, čelo k −y). */
function put(f: Fixture, template: string, x: number, y: number, extra: Record<string, unknown> = {}) {
  const depth = Number(TEMPLATES[template as 'grommet'].params.find((p) => p.key === 'depth')?.default ?? 60);
  return f.run('item.place', {
    template,
    storeyId: f.storeyId,
    point: { x, y: y + depth / 2 },
    ...extra,
  })[0]!;
}

describe(`${N} – šablony a uložení`, () => {
  it(`${N} 1: čtyři šablony doplňků s rozměry z A4 a IFC kování / el. přístroj`, () => {
    const t = TEMPLATES;
    expect([t.grommet, t.powerBlock, t.deskDrawer, t.cableTray].map((x) => x.function)).toEqual([
      'hardware',
      'electrical',
      'hardware',
      'hardware',
    ]);
    expect(t.grommet.build({ diameter: 60 }).cuts?.[0]).toMatchObject({ shape: 'circle', dx: 60 });
    const pb = t.powerBlock.build({ width: 420, depth: 130, height: 100 });
    expect([pb.width, pb.depth, pb.height]).toEqual([420, 130, 100]);
    expect(typeIfcClass(t.powerBlock)).toBe('IfcOutlet');
    expect(typeIfcClass(t.cableTray)).toBe('IfcDiscreteAccessory');
  });

  it(`${N} 2: průchodka a blok bez mount leží na horním líci desky stolu, výřez z modelu`, () => {
    const f = fixture();
    const { id, top } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    const pb = put(f, 'powerBlock', 800, 650);
    const host = { board: [id, top().id] };
    expect(faceOf(f.model.items[g]!)).toMatchObject({ host, side: 'top', u: 1400, v: 650 });
    const cuts = top().cutouts ?? [];
    expect(cuts.find((c) => c.source === g)).toMatchObject({ shape: 'circle', x: 1400, y: 650, width: 60 });
    expect(cuts.find((c) => c.source === pb)).toMatchObject({
      shape: 'rect',
      width: 420,
      depth: 130,
      radius: 5,
    });
    // Víko bloku v líci desky: spodek = líc − výška těla.
    expect(f.model.items[pb]!.elevation).toBe(750 - 100);
  });

  it(`${N} 2: zásuvka a žlab visí pod spodním lícem desky; bez desky pod bodem chyba`, () => {
    const f = fixture();
    const { top } = desk(f);
    const d = put(f, 'deskDrawer', 400, 260);
    expect(faceOf(f.model.items[d]!)).toMatchObject({ side: 'bottom', u: 400, v: 260 });
    expect(f.model.items[d]!.elevation).toBe(top().z - 90);
    expect(top().cutouts ?? []).toHaveLength(0);
    expect(() => put(f, 'grommet', 3000, 3000)).toThrow(/Pod předmětem není žádná plocha/);
  });

  it(`${N} 2: mount u, v položí kus bodem v soustavě plochy`, () => {
    const f = fixture();
    const { id, top } = desk(f);
    const [g] = f.run('item.place', {
      template: 'grommet',
      mount: { kind: 'face', host: { board: [id, top().id] }, u: 200, v: 700 },
    });
    expect(top().cutouts?.find((c) => c.source === g)).toMatchObject({ x: 200, y: 700 });
    expect(f.model.items[g!]!.storeyId).toBe(f.storeyId);
  });
});

describe(`${N} – výřez v ploše`, () => {
  it(`${N} 3: výřez přes hranu desky = chyba item.place i item.update`, () => {
    const f = fixture();
    desk(f);
    expect(() => put(f, 'grommet', 1590, 400)).toThrow(/Výřez předmětu by vyšel mimo plochu/);
    const g = put(f, 'grommet', 1400, 400);
    expect(() => f.run('item.update', { itemId: g, point: { x: 1590, y: 430 } })).toThrow(/mimo plochu/);
  });

  it(`${N} 4: posun stolu posune doplňky a výřezy, výška stolu je zvedne`, () => {
    const f = fixture();
    const { id, top } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    f.run('selection.move', { cabinetIds: [id], vector: { x: 1000, y: 0 } });
    expect(f.model.items[g]!.point.x).toBeCloseTo(2400);
    expect(top().cutouts?.find((c) => c.source === g)).toMatchObject({ x: 1400, y: 650 });
    f.run('cabinet.setTable', { cabinetId: id, height: 800 });
    expect(f.model.items[g]!.elevation).toBe(800 - 20);
  });

  it(`${N} 4: tah levé hrany nechá doplněk v půdorysu; zmenšení stolu ho uvolní s hláškou`, () => {
    const f = fixture();
    const { id, top } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: top().id, x: -200, length: 1800 });
    expect(f.model.items[g]!.point.x).toBeCloseTo(1400);
    expect(top().cutouts?.find((c) => c.source === g)).toMatchObject({ x: 1600, y: 650 });
    const r = f.editor.execute('cabinet.setTable', { cabinetId: id, width: 1400 });
    expect(r.ok && r.notes?.join(' ')).toMatch(/zůstal volně/);
    expect(faceOf(f.model.items[g]!)).toBeUndefined();
    expect(top().cutouts ?? []).toHaveLength(0);
  });

  // Kontrola rozdílu J3: doplňky už nejsou součástí skříně – smazání a kopie stolu jdou přes uložení (J1 bod 5).
  it(`${N} 4: smazaný stůl – doplňky zůstanou volně s hláškou; kopie stolu s doplňky leží na kopii`, () => {
    const f = fixture();
    const { id } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    f.run('selection.copy', { cabinetIds: [id], itemIds: [g], vectors: [{ x: 0, y: 2000, z: 0 }] });
    const copy = Object.values(f.model.items).find((x) => x.id !== g)!;
    const host = faceOf(copy)!.host as { board: [string, string] };
    expect(host.board[0]).not.toBe(id);
    const cTop = f.model.cabinets[host.board[0]]!.boards.find((b) => b.id === host.board[1])!;
    expect(cTop.cutouts?.find((c) => c.source === copy.id)).toMatchObject({ x: 1400, y: 650 });
    const r = f.editor.execute('selection.delete', { cabinetIds: [id] });
    expect(r.ok && r.notes?.join(' ')).toMatch(/zůstal volně na místě/);
    expect(faceOf(f.model.items[g]!)).toBeUndefined();
    expect(f.model.items[g]!.point.x).toBeCloseTo(1400);
  });
});

describe(`${N} – výpis, editor, AI`, () => {
  it(`${N} 5: kování stolu čte doplňky na desce; tiskárna v kování není`, () => {
    const f = fixture();
    const { c } = desk(f);
    put(f, 'grommet', 1400, 650);
    put(f, 'grommet', 200, 650);
    put(f, 'powerBlock', 800, 650);
    put(f, 'deskDrawer', 400, 260);
    f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 1200, y: 400 },
      mount: { kind: 'face' },
    });
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.name === 'Průchodka kabelů ø 60 mm')?.count).toBe(2);
    expect(rows.map((r) => r.name)).toContain('Výklopný blok zásuvek 3× 230 V + 2× USB 420 × 130 mm');
    expect(rows.map((r) => r.name)).toContain('Zásuvka pod deskou 500 × 400 mm');
    expect(rows.some((r) => r.name.startsWith('Tiskárna'))).toBe(false);
  });

  it(`${N} 6: seznam Doplňky desky = kování a el. přístroje na stole (tiskárna ne); × smaže kus i výřez`, () => {
    const f = fixture();
    const { id, top } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    const pb = put(f, 'powerBlock', 800, 650);
    f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 300, y: 400 },
      mount: { kind: 'face' },
    });
    expect(tableAccessories(f.model, id).map((x) => x.id)).toEqual([g, pb]);
    f.run('item.delete', { itemIds: [g] });
    expect(tableAccessories(f.model, id).map((x) => x.id)).toEqual([pb]);
    expect(top().cutouts?.map((c) => c.source)).toEqual([pb]);
  });

  it(`${N} 6: editor stolu kreslí kusy uložené na jeho dílcích`, () => {
    const f = fixture();
    const { id } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    expect(editorElementIds(f.model, id)).toContain(g);
  });

  it(`${N} 7, 8: cabinet.table vrací kusy na desce, item.list všechny výřezy kusu`, () => {
    const f = fixture();
    const { id } = desk(f);
    const g = put(f, 'grommet', 1400, 650);
    const t = query<{ tables: { items: { id: string }[] }[] }>(f, 'cabinet.table', { cabinetId: id });
    expect(t.tables[0]!.items.map((x) => x.id)).toEqual([g]);
    const list = query<{ items: { id: string; cutouts?: unknown[] }[] }>(f, 'item.list', {});
    expect(list.items.find((x) => x.id === g)?.cutouts).toHaveLength(1);
  });
});

it(`${N}: vlastní díl na dílci skříně má v kování skutečnou velikost (obrys květu 149, tloušťka 12)`, () => {
  const m = buildSample(findSample('calouneny-panel')!, sequentialIds());
  const names = Object.values(m.cabinets).flatMap((c) => cabinetFittings(c, m).map((r) => r.name));
  expect(names.filter((n) => n.startsWith('Rozeta'))).toEqual(['Rozeta 149 × 12 × 149 mm']);
  expect(names.filter((n) => /undefined|NaN/.test(n))).toEqual([]);
});
