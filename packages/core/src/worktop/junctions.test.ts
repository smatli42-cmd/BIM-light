// E4f / 2: spoj pracovní desky v rohu (pokos, na tupo) a v T (docs/STAV-nabytek-e4f.md, akceptační list 2–4).
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { vec } from '../geometry/index.ts';
import { fixture, furnitureGroup, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry, worktopJunctionEnds } from './geometry.ts';

const N = 'E4f / 2';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };
const add = (f: Fixture, x: number, y: number, angle = 0) =>
  f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y }, angle, ...BASE })[0]!;

/** Kuchyň do L: řada A po zadní stěně (x 0..1800, roh v ní), řada B po pravé stěně x = 1800 dopředu. */
function kitchenL() {
  const f = fixture();
  const a = [0, 600, 1200].map((x) => add(f, x, 0));
  const b = [0, -600].map((y) => add(f, 1240, y, -90));
  const id = f.run('worktop.create', { cabinetIds: [...a, ...b] })[0]!;
  return { f, a, b, id };
}
/** Deska do T: řada A po stěně (x 0..2400), poloostrov B od čela A dopředu. */
function kitchenT() {
  const f = fixture();
  const a = [0, 600, 1200, 1800].map((x) => add(f, x, 0));
  const b = [0, -600].map((y) => add(f, 900, y, -90));
  const id = f.run('worktop.create', { cabinetIds: [...a, ...b] })[0]!;
  return { f, a, b, id };
}
const geo = (f: Fixture, id: string) => worktopGeometry(f.model, f.model.worktops[id]!)!;
const round = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const areas = (f: Fixture, id: string) => geo(f, id).pieces.map((pc) => Math.round(polygonsArea(pc.outline)));

describe(`${N}: spoj desky v rohu a v T`, () => {
  it(`${N}: bez spoje je roh do L jeden kus (dosavadní chování)`, () => {
    const { f, id } = kitchenL();
    expect(geo(f, id).pieces).toHaveLength(1);
    expect(geo(f, id).joints).toEqual([]);
  });

  it(`${N}: pokos dělí roh šikmo od vnitřního rohu (přední hrany s přesahem) k vnějšímu (zadní hrany)`, () => {
    const { f, b, id } = kitchenL();
    const whole = polygonsArea(geo(f, id).outline);
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' });
    const g = geo(f, id);
    expect(g.pieces).toHaveLength(2);
    expect(g.joints.map((j) => [round(j.a), round(j.b)])).toEqual([
      [
        { x: 1220, y: -20 },
        { x: 1800, y: 560 },
      ],
    ]);
    // Kusy dohromady = celá deska; kus A = lichoběžník (0..1220 vpředu, 0..1800 vzadu).
    expect(areas(f, id).reduce((s, x) => s + x, 0)).toBeCloseTo(whole, -1);
    expect(areas(f, id)).toContain(Math.round(((1220 + 1800) / 2) * 580));
  });

  it(`${N}: na tupo – řada se spojem končí na přední hraně druhé řady, ta jde rohem celá`, () => {
    const { f, a, b, id } = kitchenL();
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'butt' });
    expect(areas(f, id)).toContain(1800 * 580);
    expect(geo(f, id).joints.map((j) => [round(j.a), round(j.b)].map((p) => p.y))).toEqual([[-20, -20]]);
    // Opačně: řada A končí na čele řady B (spára x = 1220 od přední hrany po zadní).
    f.run('worktop.setJunction', { worktopId: id, cabinetId: a[2], end: 'end', kind: 'butt' });
    expect(f.model.worktops[id]!.junctions).toHaveLength(1);
    expect(geo(f, id).joints.map((j) => [round(j.a).x, round(j.b).x])).toEqual([[1220, 1220]]);
    expect(areas(f, id)).toContain(1220 * 580);
  });

  it(`${N}: kind none spoj zruší, deska je zase jeden kus`, () => {
    const { f, b, id } = kitchenL();
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' });
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'none' });
    expect(f.model.worktops[id]!.junctions).toBeUndefined();
    expect(geo(f, id).pieces).toHaveLength(1);
  });

  it(`${N}: T – poloostrov končí na přední hraně desky po stěně; pokos v T je odmítnut s vysvětlením`, () => {
    const { f, b, id } = kitchenT();
    expect(() =>
      f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' }),
    ).toThrow(/pokos jde jen v rohu do L/);
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'butt' });
    const g = geo(f, id);
    expect(g.pieces).toHaveLength(2);
    expect(areas(f, id)).toContain(2400 * 580);
    expect(g.joints.map((j) => [round(j.a).y, round(j.b).y])).toEqual([[-20, -20]]);
  });

  it(`${N}: volný konec spoj nemá – příkaz to odmítne`, () => {
    const { f, b, id } = kitchenL();
    expect(() =>
      f.run('worktop.setJunction', { worktopId: id, cabinetId: b[1], end: 'end', kind: 'butt' }),
    ).toThrow(/je volný/);
  });

  it(`${N}: spoj jde se skříňkami – po smazání skříňky spoje zanikne, celistvost drží`, () => {
    const { f, b, id } = kitchenL();
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' });
    f.run('selection.delete', { cabinetIds: [b[0]] });
    expect(f.model.worktops[id]!.junctions).toEqual([]);
    expect(checkIntegrity(f.model).filter((x) => x.part === 'worktops')).toEqual([]);
  });
  it(`${N}: kopie skupiny přenese spoj na kopie skříněk (vztah, ne kresba)`, () => {
    const { f, a, b, id } = kitchenL();
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' });
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...a, ...b]);
    f.run('group.copy', { groupId: g, vector: { x: 0, y: 4000 } });
    const w2 = Object.values(f.model.worktops).find((w) => w.id !== id)!;
    const j = w2.junctions![0]!;
    expect(w2.cabinetIds).toContain(j.cabinetId);
    expect(j.cabinetId).not.toBe(b[0]);
    expect(worktopGeometry(f.model, w2)!.pieces).toHaveLength(2);
  });
  it(`${N}: nabídka spojů – v rohu do L oba konce (pokos i na tupo), v T jen konec poloostrova`, () => {
    const L = kitchenL();
    L.f.run('worktop.setJunction', { worktopId: L.id, cabinetId: L.b[0], end: 'start', kind: 'miter' });
    const endsL = worktopJunctionEnds(L.f.model, L.f.model.worktops[L.id]!);
    expect(endsL).toEqual(
      expect.arrayContaining([
        { cabinetId: L.a[2], end: 'end', shape: 'L', kind: 'miter' },
        { cabinetId: L.b[0], end: 'start', shape: 'L', kind: 'miter' },
      ]),
    );
    expect(endsL).toHaveLength(2);
    // Na tupo uložené na konci B: konec A ukáže, že jeho řada jde rohem celá (ne „bez spoje“).
    L.f.run('worktop.setJunction', { worktopId: L.id, cabinetId: L.b[0], end: 'start', kind: 'butt' });
    expect(worktopJunctionEnds(L.f.model, L.f.model.worktops[L.id]!)).toEqual(
      expect.arrayContaining([
        { cabinetId: L.a[2], end: 'end', shape: 'L', kind: 'through' },
        { cabinetId: L.b[0], end: 'start', shape: 'L', kind: 'butt' },
      ]),
    );
    const T = kitchenT();
    expect(worktopJunctionEnds(T.f.model, T.f.model.worktops[T.id]!)).toEqual([
      { cabinetId: T.b[0], end: 'start', shape: 'T', kind: 'none' },
    ]);
  });

  it(`${N}: zrcadlená kopie prohodí konec spoje (levý ↔ pravý), roh zůstane spojený`, () => {
    const { f, a, b, id } = kitchenL();
    f.run('worktop.setJunction', { worktopId: id, cabinetId: b[0], end: 'start', kind: 'miter' });
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...a, ...b]);
    f.run('group.transform', {
      groupIds: [g],
      mirror: { a: { x: 3000, y: 0 }, b: { x: 3000, y: 1 } },
      copy: true,
    });
    const w2 = Object.values(f.model.worktops).find((w) => w.id !== id)!;
    expect(w2.junctions).toEqual([expect.objectContaining({ end: 'end', kind: 'miter' })]);
    expect(worktopGeometry(f.model, w2)!.pieces).toHaveLength(2);
  });
});
