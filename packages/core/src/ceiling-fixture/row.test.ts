// Řada bodovek na přesné míry (navrh-podhledy P7; akceptační list docs/STAV-podhledy.md, příklady 1 až 3).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { flat } from '../ceiling/testing.ts';

/** Odpověď dotazu; chyba dotazu shodí test. */
const ask = (f: ReturnType<typeof flat>['f'], name: string, params: object): unknown => {
  const r = f.editor.query(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r.data;
};

/** Pokoj 4 000 × 5 000 s podhledem +2,600. */
function bedroom() {
  const f = fixture();
  room(f, 4000, 5000);
  const { storeyId } = f;
  const [roomId] = f.run('room.create', { storeyId, point: vec(2000, 2500) });
  const [ceilingId] = f.run('ceiling.create', { roomId, clearHeight: 2600 }) as [Id];
  const array = (p: Record<string, unknown> = {}) =>
    [...f.run('ceiling.arrayFixtures', { storeyId, point: vec(810, 2500), ...p })] as Id[];
  const set = (fixtureIds: readonly Id[], p: Record<string, unknown>) =>
    f.run('ceiling.setFixtureRow', { fixtureIds, ...p });
  const at = () =>
    Object.values(f.model.electroElements).map((e) =>
      e.host.kind === 'free' ? [Math.round(e.host.point.x), Math.round(e.host.point.y)] : [],
    );
  const row = (fixtureIds: readonly Id[], p = {}) =>
    ask(f, 'ceiling.fixtureRow', { fixtureIds, ...p }) as Record<string, number>;
  return { f, storeyId, ceilingId, array, set, at, row, ys: () => at().map((p) => p[1]) };
}

describe('navrh-podhledy P7: řada bodovek', () => {
  it('navrh-podhledy P7: řada se v pokoji rozdělí sama, od stěny je polovina rozteče', () => {
    const t = bedroom();
    const ids = t.array();
    expect(t.at()).toEqual([625, 1875, 3125, 4375].map((y) => [800, y]));
    expect(t.row(ids)).toMatchObject({ count: 4, rows: 1, edge: 625, spacing: 1250, side: 800 });
    expect(t.row(ids)).toMatchObject({ length: 5000, width: 4000, walls: true });
  });

  it('navrh-podhledy P7: čísla řady se dopočítají souměrně a kusy zůstanou tytéž', () => {
    const t = bedroom();
    const ids = t.array();
    t.set(ids, { spacing: 1200 });
    expect(t.ys()).toEqual([700, 1900, 3100, 4300]);
    t.set(ids, { edge: 500 });
    expect(t.row(ids)['spacing']).toBeCloseTo(1333.3, 1);
    const made = t.set(ids, { count: 5 });
    expect(made).toHaveLength(1);
    expect(t.ys().sort((a, b) => Number(a) - Number(b))).toEqual([500, 1500, 2500, 3500, 4500]);
    const five = [...ids, ...made];
    t.set(five, { count: 3 });
    expect(Object.keys(t.f.model.electroElements)).toEqual(ids.slice(0, 3));
    expect(t.ys()).toEqual([833, 2500, 4167]);
    t.set(ids.slice(0, 3), { side: 900 });
    expect(t.at().map((p) => p[0])).toEqual([900, 900, 900]);
  });

  it('navrh-podhledy P7: druhá řada stojí stejně daleko od protější stěny', () => {
    const t = bedroom();
    const ids = t.array();
    const all = [...ids, ...t.set(ids, { rows: 2 })];
    expect(all).toHaveLength(8);
    expect(t.row(all)).toMatchObject({ count: 4, rows: 2, side: 800, rowSpacing: 2400 });
    t.set(all, { rowSpacing: 2000 });
    expect(t.row(all)).toMatchObject({ side: 1000, rowSpacing: 2000, spacing: 1250 });
    const all2 = t.set(all, { rows: 1 });
    expect(all2).toEqual([]);
    expect(t.at()).toHaveLength(4);
  });

  it('navrh-podhledy P7: směr řady drží, i když je řad víc než kusů v řadě', () => {
    const t = bedroom();
    const ids = t.array({ count: 2 });
    const all = [...ids, ...t.set(ids, { rows: 3, along: vec(0, 1) })];
    expect(t.row(all, { along: vec(0, 1) })).toMatchObject({ count: 2, rows: 3 });
    expect(t.row(all)).toMatchObject({ count: 3, rows: 2 });
  });

  it('navrh-podhledy P7: řada, která se nevejde nebo se překrývá, řekne proč', () => {
    const t = bedroom();
    const ids = t.array();
    expect(() => t.set(ids, { spacing: 1700 })).toThrow(/nevejde: na délku je tu 5\u00a0000 mm/);
    expect(() => t.set(ids, { edge: 2450 })).toThrow(/překrývaly/);
    expect(() => t.set(ids, { side: 10 })).toThrow(/na šířku/);
    expect(() => t.set(ids, { edge: 500, spacing: 900 })).toThrow(/druhé se dopočítá/);
    expect(() => t.set(ids, { count: 2.5 })).toThrow(/celé číslo/);
    expect(() => t.array({ point: vec(9000, 9000) })).toThrow(/mimo podhled/);
  });

  it('navrh-podhledy P7: v úzkém pásu po obvodu sedne řada na jeho osu', () => {
    const { f, add } = flat();
    const ceilingId = add({ clearHeight: 2650 });
    f.run('ceiling.addLevel', { ceilingId, kind: 'band', width: 500, clearHeight: 2500 });
    f.run('ceiling.arrayFixtures', { storeyId: f.storeyId, point: vec(3000, 90) });
    const pts = Object.values(f.model.electroElements).map((e) => e.host.kind === 'free' && e.host.point);
    expect(pts).toHaveLength(6);
    for (const p of pts) expect(p && Math.round(p.y)).toBe(250);
  });

  it('navrh-podhledy P7: celá řada se pozná z jednoho kusu, jiná řada do ní nepatří', () => {
    const t = bedroom();
    const ids = t.array();
    t.array({ point: vec(3000, 1000), count: 3 });
    const list = ask(t.f, 'ceiling.fixtures', {}) as { id: Id; row: Id[] }[];
    expect(list.find((x) => x.id === ids[1])?.row.sort()).toEqual(ids);
  });
});
