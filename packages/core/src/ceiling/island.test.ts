// Hotový ostrůvek s LED (náčrt uživatele 27. 12. 2026): těleso 2000 × 2000 × 100, nad ním mezera 100, krček ze všech stran
// zapuštěný o 100 a LED pásek na vodorovné polici tělesa.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { isClosedMesh } from '../mesh/check.ts';
import { ceilingFaces, profiledRuns } from './edge-bodies.ts';
import { ISLAND_DEFAULTS } from './island.ts';
import { ceilingIssues } from './check.ts';
import { ceilingSummary } from './summary.ts';
import { box, flat } from './testing.ts';
import { roomPolys, solvedCeiling } from './solve.ts';
import { intersectPolys, polygonsArea } from '../covering/polygon.ts';
import type { Room } from '../room/types.ts';
import { fixture, room } from '../testing/fixture.ts';

const P = 'náčrt ostrůvku 27. 12. 2026';
type Flat = ReturnType<typeof flat>;

const place = (t: Flat, p: Record<string, unknown> = {}) =>
  t.f.run('ceiling.createIsland', { roomId: t.roomId, ...p })[0] as Id;
const sum = (t: Flat, id: Id) => ceilingSummary(t.f.model, t.ceiling(id));
/** Míry ostrůvku pod holým stropem. */
const bare = (t: Flat, id: Id) => sum(t, id).levels[0]?.island;
const change = (t: Flat, p: Record<string, unknown>) => t.f.run('ceiling.updateIsland', p);

describe(P, () => {
  it(`${P}: pod holým stropem vznikne jedním příkazem přesně těleso 100, mezera 100 a krček o 100 dovnitř`, () => {
    const t = flat();
    const id = place(t);
    expect(bare(t, id)).toEqual({ width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 });
    const s = t.ceiling(id);
    expect([s.structure - s.bottom, s.plan[0]?.outer.length]).toEqual([200, 4]);
    const runs = profiledRuns(t.f.model, s);
    expect(runs.every((r) => r.profile.neck === -100)).toBe(true);
    expect(sum(t, id).ledLength).toBeGreaterThan(4 * 1800);
    expect(ceilingIssues(t.f.model, s)).toEqual([]);
    expect(Object.values(t.f.model.ceilings)).toHaveLength(1);
  });

  it(`${P}: LED leží na vodorovné polici, která těleso nahoře zavře až ke krčku`, () => {
    const t = flat();
    const id = place(t);
    const [run] = profiledRuns(t.f.model, t.ceiling(id));
    const parts = (run?.profile.parts ?? []).flatMap((p) => ('x0' in p ? [p] : []));
    const led = parts.find((p) => p.role === 'led');
    const shelf = parts.find((p) => p.role === 'board' && p.x0 === -100 && p.z1 === 100);
    expect(shelf?.x1).toBeGreaterThan(-20);
    expect(led?.z0).toBe(100);
    expect(((led?.x0 ?? 0) + (led?.x1 ?? 0)) / 2).toBe(-50);
  });

  it(`${P}: pod podhledem místnosti se zavěsí na něj jako úroveň, podhled zůstane jeden`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const levelId = place(t);
    const level = sum(t, ceilingId).levels.find((l) => l.id === levelId);
    expect(Object.keys(t.f.model.ceilings)).toEqual([ceilingId]);
    expect(level?.clearHeight).toBe(2450);
    expect(level?.island).toEqual(ISLAND_DEFAULTS);
    expect(level?.box?.gaps).toMatchObject({ left: 2600, right: 2600 });
  });

  it(`${P}: střed určí klik, bez něj je ostrůvek nad stolem; druhý na stejném místě nevznikne`, () => {
    const t = flat();
    const at = place(t, { center: vec(2000, 1500) });
    expect(sum(t, at).levels[0]?.box?.gaps ?? t.ceiling(at).plan[0]?.outer).toBeTruthy();
    expect(Math.min(...(t.ceiling(at).plan[0]?.outer ?? []).map((p) => p.x))).toBe(1000);
    expect(() => place(t, { center: vec(2000, 1500) })).toThrow(/už ostrůvek je/);
    const s = flat();
    s.f.run('item.place', { storeyId: s.f.storeyId, template: 'table', point: vec(5000, 3000) });
    expect(Math.min(...(s.ceiling(place(s)).plan[0]?.outer ?? []).map((p) => p.x))).toBeGreaterThan(3500);
  });

  it(`${P}: všech šest čísel jde potom změnit jedním příkazem, střed zůstane`, () => {
    const t = flat();
    const id = place(t);
    const next = { width: 2400, depth: 1600, body: 120, gap: 80, inset: 150, radius: 200 };
    change(t, { ceilingId: id, ...next });
    expect(bare(t, id)).toEqual(next);
    const xs = (t.ceiling(id).plan[0]?.outer ?? []).map((p) => p.x);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(3600, 3);
    // Jen mezera: výška spodku jde dolů, těleso zůstane.
    change(t, { ceilingId: id, gap: 150 });
    expect(bare(t, id)).toMatchObject({ body: 120, gap: 150 });
    expect(Object.values(t.f.model.ceilingEdgeTypes)).toHaveLength(1);
  });

  it(`${P}: totéž u ostrůvku pod podhledem; jiný ostrůvek se stejnými mírami se nezmění`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const [a, b] = [
      place(t, { center: vec(1500, 2500), width: 1000 }),
      place(t, { center: vec(5000, 2500), width: 1000 }),
    ];
    change(t, { ceilingId, levelId: a, body: 60, gap: 140, inset: 200 });
    const of = (id: Id) => sum(t, ceilingId).levels.find((l) => l.id === id)?.island;
    expect(of(a)).toMatchObject({ body: 60, gap: 140, inset: 200, width: 1000 });
    expect(of(b)).toMatchObject({ body: 100, gap: 100, inset: 100 });
  });

  it(`${P}: zmenšení ostrůvku zmenší poloměr rohu, míra mimo meze se odmítne s mezemi`, () => {
    const t = flat();
    const id = place(t, { radius: 900 });
    change(t, { ceilingId: id, width: 1000 });
    expect(bare(t, id)?.radius).toBe(500);
    expect(() => change(t, { ceilingId: id, gap: 5 })).toThrow(/Mezera nad tělesem: hodnota jde od 20/);
    expect(() => change(t, { ceilingId: id, inset: 470 })).toThrow(/Zapuštění krčku.*do 450/);
    expect(() => place(flat(), { width: 9000 })).toThrow(/nevejde/);
  });

  it(`${P}: 3D těleso s policí je uzavřené, obyčejný LED kaslík ostrůvek není`, () => {
    const t = flat();
    const own = place(t, { radius: 250 });
    const faces = ceilingFaces(t.f.model, t.ceiling(own));
    expect(faces.filter((f) => f.role === 'board').map((f) => [f.z0, f.z1])).toContainEqual([2687.5, 2700]);
    for (const f of faces) if (f.mesh) expect(isClosedMesh(f.mesh)).toBe(true);
    const u = flat();
    const id = u.add({ preset: 'island', clearHeight: 2650 });
    expect(sum(u, id).levels.map((l) => l.island)).toEqual([undefined, undefined]);
  });
});

describe('návrh podhledů / úroveň Základní s vlastním obrysem', () => {
  const own = (t: Flat) => t.add({ points: box(1000, 1000, 2725, 2725), clearHeight: 2650 });
  const base = (t: Flat, id: Id) => sum(t, id).levels[0]?.box;

  it('návrh podhledů / Základní: šířka, hloubka a odstupy od stěn jdou zadat jako u ostrůvku', () => {
    const t = flat();
    const ref = { ceilingId: own(t), levelId: 'base' };
    expect(base(t, ref.ceilingId)).toMatchObject({ width: 1725, depth: 1725, gaps: { left: 1000 } });
    t.f.run('ceiling.updateLevel', { ...ref, width: 2000, depth: 1800 });
    expect(base(t, ref.ceilingId)).toMatchObject({ width: 2000, depth: 1800, gaps: { left: 1000 } });
    t.f.run('ceiling.updateLevel', { ...ref, left: 300, radius: 200 });
    expect(base(t, ref.ceilingId)).toMatchObject({ width: 2000, gaps: { left: 300 } });
    expect(sum(t, ref.ceilingId).levels[0]?.radius).toBe(200);
    t.f.run('ceiling.moveLevel', { ...ref, to: 'roomAxis' });
    expect(base(t, ref.ceilingId)?.gaps).toMatchObject({ left: 2600, right: 2600 });
  });

  it('návrh podhledů / Základní: podhled podle místnosti rozměry nemá a příkaz řekne proč', () => {
    const t = flat();
    const ref = { ceilingId: t.add({ clearHeight: 2650 }), levelId: 'base' };
    expect(base(t, ref.ceilingId)).toBeUndefined();
    expect(() => t.f.run('ceiling.updateLevel', { ...ref, width: 2000 })).toThrow(/drží obrys místnosti/);
  });

  it(`${P}: ostrůvek u stěny se po zvětšení do stěny nezasune; LED kaslík zůstane obyčejný`, () => {
    const t = flat();
    const ceilingId = place(t, { center: vec(1000, 1000) });
    change(t, { ceilingId, width: 2600 });
    expect(base(t, ceilingId)?.gaps).toMatchObject({ left: 0, bottom: 0 });
    const plain = own(t);
    t.f.run('ceiling.setEdge', { ceilingId: plain, a: 'base', b: 'free', edge: 'led' });
    const kinds = Object.values(t.f.model.ceilingEdgeTypes).map((x) => x.strip);
    expect(kinds).toEqual(['shelf', 'lip']);
  });
});

describe('kontrola rozdílu 27. 12. 2026 / položení ostrůvku', () => {
  const K = 'kontrola rozdílu 27. 12. 2026';
  const xs = (t: Flat, id: Id) => (t.ceiling(id).plan[0]?.outer ?? []).map((p) => p.x);

  it(`${K}: ostrůvek zasahující pod nižší pás visí od něj, mezera drží při položení, změně šířky i po tahu`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const band = { ceilingId, kind: 'band', width: 600, clearHeight: 2500 };
    t.f.run('ceiling.addLevel', band);
    const of = (id: Id) => sum(t, ceilingId).levels.find((l) => l.id === id);
    const low = place(t, { center: vec(1500, 2500) });
    expect([of(low)?.island?.gap, of(low)?.clearHeight]).toEqual([100, 2300]);
    t.f.run('ceiling.deleteLevel', { ceilingId, levelId: low });
    // Uprostřed visí od základní úrovně; roztažený pod pás klesne pod něj a mezeru drží.
    const mid = place(t);
    expect(of(mid)?.clearHeight).toBe(2450);
    change(t, { ceilingId, levelId: mid, depth: 4600 });
    expect([of(mid)?.island?.gap, of(mid)?.clearHeight]).toEqual([100, 2300]);
    change(t, { ceilingId, levelId: mid, depth: 2000 });
    expect([of(mid)?.island?.gap, of(mid)?.clearHeight]).toEqual([100, 2450]);
    // Těsně podél pásu a po tahu myší pod pás jde měnit dál.
    t.f.run('ceiling.updateLevel', { ceilingId, levelId: mid, left: 200 });
    change(t, { ceilingId, levelId: mid, width: 1800 });
    expect(of(mid)?.island).toMatchObject({ width: 1800, body: 100 });
    expect(of(mid)?.island?.gap).toBeGreaterThanOrEqual(20);
    change(t, { ceilingId, levelId: mid, center: vec(1600, 2500), gap: 100 });
    expect(of(mid)?.island?.gap).toBe(100);
  });

  it(`${K}: klik u stěny ostrůvek odsune, do stěny nevleze`, () => {
    const t = flat();
    expect(Math.min(...xs(t, place(t, { center: vec(500, 2500) })))).toBeCloseTo(0, 3);
    const u = flat();
    const { storeyId } = u.f;
    expect(
      Math.max(...xs(u, u.f.run('ceiling.createIsland', { storeyId, center: vec(6900, 2500) })[0] as Id)),
    ).toBeCloseTo(7200, 3);
  });

  it(`${K}: do ostrůvku, který tu je, se druhý nepoloží ani středem vedle něj; o kus dál ano`, () => {
    const t = flat();
    place(t, { center: vec(1500, 2500) });
    expect(() => place(t, { center: vec(3000, 2500) })).toThrow(/už ostrůvek je/);
    place(t, { center: vec(5000, 2500) });
    expect(Object.keys(t.f.model.ceilings)).toHaveLength(2);
  });

  it(`${K}: na bouraný podhled se ostrůvek nezavěsí`, () => {
    const t = flat();
    const old = t.add({ clearHeight: 2500, status: 'demolished' });
    const id = place(t);
    expect(id in t.f.model.ceilings && id !== old).toBe(true);
    expect(bare(t, id)?.gap).toBe(100);
  });

  it(`${K}: v místnosti do L leží ostrůvek bez zadaného místa uvnitř`, () => {
    const f = fixture();
    const pts = [vec(0, 0), vec(0, 8000), vec(2500, 8000), vec(2500, 2500), vec(8000, 2500), vec(8000, 0)];
    const ids: string[] = [];
    pts.forEach((a, i) => {
      const connections = i ? [{ end: 'start', wallId: ids[i - 1], at: 'ATEND' }] : [];
      if (i === pts.length - 1) connections.push({ end: 'end', wallId: ids[0], at: 'ATSTART' });
      ids.push(f.line(a, pts[(i + 1) % pts.length] as typeof a, { connections }));
    });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1200, 1200) });
    const [id] = f.run('ceiling.createIsland', { roomId, width: 1000, depth: 1000 });
    const s = solvedCeiling(f.model, id as Id);
    const own = f.model.rooms[roomId as Id] as Room;
    expect(s && polygonsArea(intersectPolys(s.plan, roomPolys(f.model, own)))).toBeCloseTo(1e6, -1);
  });

  it(`${K}: v podkroví se ostrůvek pod hřeben vejde a drží výšku, do šikminy se nepoloží`, () => {
    const f = fixture();
    const walls = room(f, 5000, 6000);
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1000 },
      rect: { a: vec(-300, -300), b: vec(5300, 6300) },
    });
    f.run('wall.attachRoof', { wallIds: walls, roofId });
    const [roomId] = f.run('room.create', {
      ...{ storeyId: f.storeyId, point: vec(2500, 3000), top: { kind: 'height', value: 2600 } },
    });
    expect(() => f.run('ceiling.createIsland', { roomId, center: vec(1000, 3000) })).toThrow(/šikminy/);
    const [id] = f.run('ceiling.createIsland', { roomId, width: 1000, depth: 1000 }) as [Id];
    const low = () => solvedCeiling(f.model, id)?.bottom;
    expect(low()).toBe(2400);
    f.run('ceiling.updateIsland', { ceilingId: id, width: 1200 });
    expect(low()).toBe(2400);
  });
});
