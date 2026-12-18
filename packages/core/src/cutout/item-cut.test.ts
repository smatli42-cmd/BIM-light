// Výřez z modelu předmětu (navrh-jednotny-predmet, etapa J2; akceptační list a Rozhodl Code J2 v
// docs/STAV-predmet.md): dřez a varná deska leží na ploše (mount face), výřez dává díl výřez modelu a dělá
// se jen v hostiteli uložení – nikdy podle bodu.
import { describe, expect, it } from 'vitest';
import { itemShape } from '../item/frame.ts';
import { faceOf } from '../item/mount-types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';

const N = 'navrh-jednotny-predmet J2';
const BASE = { width: 600, height: 870, depth: 600, plinth: 100 };

/** Skříňky po 600 mm od x0 (čelo y = 0, záda y = 600) a pracovní deska přes ně. */
function kitchen(f: Fixture, x0 = 0, n = 2) {
  const cabs = Array.from(
    { length: n },
    (_, i) =>
      f.run('cabinet.create', { storeyId: f.storeyId, point: { x: x0 + i * 600, y: 0 }, ...BASE })[0]!,
  );
  return { cabs, wt: f.run('worktop.create', { cabinetIds: cabs })[0]! };
}

/** Dřez nad levou skříňkou: střed kusu (300, 290). */
const sink = (f: Fixture, extra: Record<string, unknown> = {}) =>
  f.run('item.place', { template: 'sink', storeyId: f.storeyId, point: { x: 300, y: 540 }, ...extra })[0]!;
/** Varná deska nad pravou skříňkou: střed kusu (900, 300). */
const hob = (f: Fixture) =>
  f.run('item.place', { template: 'hob', storeyId: f.storeyId, point: { x: 900, y: 560 } })[0]!;

const cuts = (f: Fixture, wt: string) => f.model.worktops[wt]?.cutouts ?? [];
const cutOf = (f: Fixture, wt: string, id: string) => cuts(f, wt).find((c) => c.source === id);
const top = (f: Fixture, wt: string) => worktopGeometry(f.model, f.model.worktops[wt]!)!.z1;
const error = (f: Fixture, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};

describe(`${N}: výřez z modelu`, () => {
  it(`${N} 1: dřez a varná deska bez mount – uložení na desce, výřez z dílu výřez, výška jako dřív`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const s = sink(f);
    const h = hob(f);
    expect(f.model.items[s]!.mount).toMatchObject({ kind: 'face', side: 'top', host: { worktop: wt } });
    expect(faceOf(f.model.items[h]!)?.host).toMatchObject({ worktop: wt });
    expect(cutOf(f, wt, s)).toMatchObject({ id: s, shape: 'rect', width: 560, depth: 460, radius: 10 });
    expect(cutOf(f, wt, s)!.x).toBeCloseTo(300, 6);
    expect(cutOf(f, wt, s)!.y).toBeCloseTo(290, 6);
    expect(cutOf(f, wt, h)).toMatchObject({ width: 560, depth: 490, radius: 0 });
    expect(cutOf(f, wt, h)!.y).toBeCloseTo(300, 6);
    // Lem dřezu leží na desce (vana 180 pod lícem), sklo varné desky 6 mm nad lícem.
    expect(f.model.items[s]!.elevation).toBeCloseTo(top(f, wt) - 180, 6);
    const it = f.model.items[h]!;
    expect(it.elevation + itemShape(f.model, it)!.height).toBeCloseTo(top(f, wt) + 6, 6);
  });

  it(`${N} 1: šablona dřezu nese díl výřez pod lícem, tělesa se nemění`, () => {
    const f = fixture();
    kitchen(f);
    const s = sink(f);
    const shape = itemShape(f.model, f.model.items[s]!)!;
    expect(shape.cuts).toEqual([
      { shape: 'rect', x: 20, y: 20, z: 0, dx: 560, dy: 460, dz: 180, radius: 10 },
    ]);
    expect(shape.boxes).toHaveLength(2);
  });

  it(`${N} 2: posun skříňky pod dřezem posune dřez i výřez, posun druhé skříňky je nechá stát`, () => {
    const f = fixture();
    const { cabs, wt } = kitchen(f);
    const s = sink(f);
    const h = hob(f);
    f.run('selection.move', { cabinetIds: [cabs[0]], vector: { x: 0, y: -100, z: 0 } });
    expect(cutOf(f, wt, s)!.y).toBeCloseTo(190, 6);
    expect(f.model.items[s]!.point.y).toBeCloseTo(440, 6);
    expect(cutOf(f, wt, h)!.y).toBeCloseTo(300, 6);
    f.run('selection.move', { cabinetIds: [cabs[1]], vector: { x: 200, y: 0, z: 0 } });
    expect(cutOf(f, wt, h)!.x).toBeCloseTo(1100, 6);
    expect(cutOf(f, wt, s)!.x).toBeCloseTo(300, 6);
    f.run('selection.move', { cabinetIds: cabs, vector: { x: 500, y: 0, z: 0 } });
    expect(cutOf(f, wt, s)!.x).toBeCloseTo(800, 6);
    expect(cutOf(f, wt, h)!.x).toBeCloseTo(1600, 6);
  });

  it(`${N} 3: dřez mimo desku – vložení i posun příkazem jsou chyba`, () => {
    const f = fixture();
    kitchen(f);
    const out = error(f, 'item.place', {
      template: 'sink',
      storeyId: f.storeyId,
      point: { x: 3000, y: 3000 },
    });
    expect(out).toMatch(/Pod předmětem není žádná plocha/);
    const s = sink(f);
    expect(error(f, 'item.update', { itemId: s, point: { x: 3000, y: 3000 } })).toMatch(/mimo plochu/);
  });

  it(`${N} 3: tah dřezu mimo plochy – volně s hláškou a bez výřezu; tah na jinou desku – výřez v ní`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const other = kitchen(f, 3000, 1).wt;
    const s = sink(f);
    f.run('selection.move', { itemIds: [s], vector: { x: 3000, y: 0, z: 0 } });
    expect(faceOf(f.model.items[s]!)?.host).toMatchObject({ worktop: other });
    expect(cuts(f, wt)).toEqual([]);
    expect(cutOf(f, other, s)!.x).toBeCloseTo(3300, 6);
    const r = f.editor.execute('selection.move', { itemIds: [s], vector: { x: 0, y: 3000, z: 0 } });
    expect(r.ok && r.notes?.join()).toContain('zůstal volně na místě');
    expect(f.model.items[s]!.mount).toBeUndefined();
    expect(cuts(f, other)).toEqual([]);
  });

  it(`${N} 4: smazaná pracovní deska – dřez volně s hláškou, výřez nikde (ani ve stropu skříňky)`, () => {
    const f = fixture();
    const { cabs, wt } = kitchen(f);
    const s = sink(f);
    const r = f.editor.execute('worktop.delete', { worktopIds: [wt] });
    expect(r.ok && r.notes?.join()).toContain('zůstal volně na místě');
    expect(f.model.items[s]!.mount).toBeUndefined();
    const boards = cabs.flatMap((c) => f.model.cabinets[c]!.boards);
    expect(boards.filter((b) => b.cutouts?.length)).toEqual([]);
  });

  it(`${N} 4: volný dřez (mount free) a zbouraný dřez výřez nedělají`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const free = sink(f, { mount: { kind: 'free' } });
    expect(f.model.items[free]!.mount).toBeUndefined();
    expect(cuts(f, wt)).toEqual([]);
    const s = sink(f);
    expect(cuts(f, wt)).toHaveLength(1);
    f.run('item.update', { itemId: s, status: 'demolished' });
    expect(cuts(f, wt)).toEqual([]);
  });

  it(`${N} 2: zadaná výška u dřezu bez mount – leží na desce a hláška řekne, že výška platí jen volně`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const r = f.editor.execute('item.place', {
      template: 'sink',
      storeyId: f.storeyId,
      point: { x: 300, y: 540 },
      elevation: 500,
    });
    expect(r.ok && r.notes?.join()).toContain('mount { kind: "free" }');
    expect(cuts(f, wt)).toHaveLength(1);
  });

  it(`${N} 5: umyvadlo na skříňce bez pracovní desky – výřez ve stropu skříňky (hostitel dílec)`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    const s = sink(f);
    const topBoard = f.model.cabinets[c!]!.boards.find((b) => b.gen === 'top')!;
    expect(faceOf(f.model.items[s]!)?.host).toEqual({ board: [c, topBoard.id] });
    expect(topBoard.cutouts?.[0]).toMatchObject({ source: s, width: 560 });
    expect(topBoard.cutouts![0]!.x).toBeCloseTo(300 - topBoard.x, 6);
  });

  it(`${N} 6: komínová digestoř volně 650 nad deskou, vestavná na spodním líci horní skříňky`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const at = { template: 'hood', storeyId: f.storeyId, point: { x: 900, y: 600 } };
    const [chimney] = f.run('item.place', at);
    expect(f.model.items[chimney!]!.mount).toBeUndefined();
    expect(f.model.items[chimney!]!.elevation).toBeCloseTo(top(f, wt) + 650, 6);
    const [far] = f.run('item.place', { ...at, point: { x: 5000, y: 5000 } });
    expect(f.model.items[far!]!.elevation).toBe(1500);
    const high = { width: 600, height: 720, depth: 350, plinth: 0, elevation: 1500 };
    const [upper] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 250 }, ...high });
    const [built] = f.run('item.place', {
      ...at,
      point: { x: 300, y: 600 },
      params: { style: 'built-in', depth: 300, height: 200 },
    });
    const face = faceOf(f.model.items[built!]!);
    expect(face?.side).toBe('bottom');
    expect(face && 'board' in face.host && face.host.board[0]).toBe(upper);
    expect(f.model.items[built!]!.elevation + 200).toBeCloseTo(1500, 3);
  });

  it(`${N} 8: item.list vrací výřezy kusu (hostitel a rozměr)`, () => {
    const f = fixture();
    const { wt } = kitchen(f);
    const s = sink(f);
    const r = f.editor.query('item.list', { itemId: s });
    const list = (r.ok ? r.data : null) as { items: { cutouts?: unknown[] }[] };
    expect(list.items[0]!.cutouts).toHaveLength(1);
    expect(list.items[0]!.cutouts![0]).toMatchObject({
      host: { worktop: wt },
      id: s,
      shape: 'rect',
      width: 560,
      depth: 460,
    });
  });
});
