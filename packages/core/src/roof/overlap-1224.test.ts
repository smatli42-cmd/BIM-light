// Dům s odskokem: přesah štítu mírnější roviny dosedne na krytinu strmější a neprostupuje do ní (fronta R1224-1).
// Prostup se měří svislými paprsky v rastru: délka, kde jsou vrstvy obou rovin najednou, × plocha pole.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { vec } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSolids3d } from '../solids-3d/roof-solids.ts';
import { roofSolids, roofSolidsCut, solidTriangles, type RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

const K = 'fronta R1224-1';

const triangles = new WeakMap<RoofSolid, [Vec3, Vec3, Vec3][]>();
/** Úseky výšky, ve kterých je svislice v bodě (x, y) uvnitř tělesa. */
function inside(s: RoofSolid, x: number, y: number): [number, number][] {
  if (!triangles.has(s)) triangles.set(s, solidTriangles(s));
  const zs = triangles.get(s)!.flatMap(([a, b, c]) => {
    const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(den) < 1e-9) return [];
    const u = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / den;
    const v = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / den;
    return u < 0 || v < 0 || u + v > 1 ? [] : [u * a.z + v * b.z + (1 - u - v) * c.z];
  });
  zs.sort((p, q) => p - q);
  return zs.flatMap((z, i) => (i % 2 ? [[zs[i - 1]!, z] as [number, number]] : []));
}

type SolidsOf = (m: Model, r: Roof) => RoofSolid[];
/** Celé vrstvy bez zakončení v přesahu. */
const cut: SolidsOf = (m, r) => roofSolidsCut(m, r, undefined, false);

function houseOf<T>(
  a: number,
  b: number,
  overhang: number,
  eaveCut: Roof['eaveCut'] | undefined,
  of: (m: Model, r: Roof) => T,
): T {
  const f = fixture();
  const s = (slope: number) => ({ kind: 'slope', slope, overhang });
  const g = { kind: 'gable', slope: 45, overhang };
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    outline: [vec(0, 0), vec(6000, 0), vec(6000, 500), vec(12000, 500), vec(12000, 8000), vec(0, 8000)],
    edges: [s(a), g, s(b), g, s(45), g],
    ...(eaveCut && { eaveCut }),
  });
  return of(f.model, f.model.elements[id!] as Roof);
}
const house = (
  a: number,
  b: number,
  overhang = 500,
  eaveCut?: Roof['eaveCut'],
  solidsOf: SolidsOf = roofSolids,
) => houseOf(a, b, overhang, eaveCut, solidsOf);

const STEP = 50;
/** Objem prostupu mírnější roviny 0 a strmější 2 (litry) a objem přesahu roviny 0 za štítkem x = 6000. */
function measure(solids: readonly RoofSolid[]) {
  const [up, low] = [0, 2].map((i) => solids.filter((s) => s.plane === i)) as [RoofSolid[], RoofSolid[]];
  let [both, over] = [0, 0];
  for (let x = 5425; x < 6600; x += STEP)
    for (let y = -975; y < 2500; y += STEP) {
      const a = up.flatMap((s) => inside(s, x + 0.3, y + 0.7));
      const b = low.flatMap((s) => inside(s, x + 0.3, y + 0.7));
      for (const [z0, z1] of a) {
        if (x > 6000) over += z1 - z0;
        for (const [w0, w1] of b) both += Math.max(0, Math.min(z1, w1) - Math.max(z0, w0));
      }
    }
  const k = (STEP * STEP) / 1e6;
  return { both: both * k, over: over * k };
}

const sound = (ps: readonly Vec3[]) =>
  ps.every((p) => [p.x, p.y, p.z].every(Number.isFinite)) && signedArea(ps) > 0;

describe(`${K}: přesah štítu dosedne na krytinu sousední roviny`, () => {
  // Před opravou 63 až 242 litrů prostupu (30° a 45°, přesah 500: 102 l).
  for (const [a, b] of [
    [20, 45],
    [30, 45],
    [40, 45],
  ] as const)
    for (const overhang of [500, 1000])
      it(`${K}: sklony ${a}° a ${b}°, přesah ${overhang} – vrstvy se neprostupují, přesah nad nižší střechou zůstane`, () => {
        const solids = house(a, b, overhang);
        const m = measure(solids);
        expect(m.both).toBeLessThan(0.01);
        expect(m.over).toBeGreaterThan(200);
        for (const s of solids) expect([sound(s.top), sound(s.bottom)]).toEqual([true, true]);
      });

  it(`${K}: stejně při okapu kolmo k rovině i vodorovně`, () => {
    for (const cut of ['perpendicular', 'horizontal'] as const)
      expect(measure(house(30, 45, 500, cut)).both, cut).toBeLessThan(0.01);
  });
});

/** Svislá tloušťka krytiny v ploše roviny 0. */
function tileDepth(list: readonly RoofSolid[]): number {
  const top = list.filter((s) => s.plane === 0).at(-1)!;
  const [p, q] = inside(top, 3000.3, 1000.7)[0]!;
  return q - p;
}

const L = 'fronta R2812-4';
describe(`${L}: přesah nízko nad sousední střechou se ořízne zdola o její krytinu`, () => {
  // Před opravou 33, 171, 15 a 18 litrů prostupu; roviny se nad přesahem neprotnou.
  for (const [a, b, overhang] of [
    [45, 30, 500],
    [45, 30, 1000],
    [44, 45, 500],
    [44, 45, 1000],
  ] as const)
    it(`${L}: sklony ${a}° a ${b}°, přesah ${overhang} – vrstvy se neprostupují, okap ani krytina se nehnou`, () => {
      const [before, after] = [roofSolids, cut].map((f) => house(a, b, overhang, undefined, f));
      const m = measure(after!);
      expect(measure(before!).both).toBeGreaterThan(10);
      expect(m.both).toBeLessThan(0.05);
      expect(m.over).toBeGreaterThan(200);
      for (const s of after!) expect([sound(s.top), sound(s.bottom)]).toEqual([true, true]);
      // Krytina přesahu nad nižší střechou zůstala v plné tloušťce (tam, kde přesah nekončí), okap v téže výšce.
      const tiles = (list: readonly RoofSolid[]) =>
        list.filter((s) => s.plane === 0 && s.layer === Math.max(...list.map((x) => x.layer)));
      const low = (list: readonly RoofSolid[]) =>
        Math.min(...tiles(list).flatMap((s) => s.top.map((q) => q.z)));
      expect(low(after!)).toBeCloseTo(low(before!), 3);
      const depth = (y: number) =>
        tiles(after!)
          .flatMap((s) => inside(s, 6200.3, y + 0.7))
          .map(([p, q]) => q - p);
      expect(depth(1000)).toHaveLength(1);
      expect(depth(1000)[0]).toBeCloseTo(tileDepth(before!), 0);
    });

  it(`${L}: kde by zbyl klín tenčí než krytina, přesah skončí; dál od krytiny zůstane`, () => {
    const solids = house(45, 30, 1000, undefined, cut);
    const at = (y: number) => solids.filter((s) => s.plane === 0).flatMap((s) => inside(s, 6200.3, y + 0.7));
    expect(at(-900)).toEqual([]);
    expect(at(-600).length).toBeGreaterThan(0);
    expect(solids.filter((s) => s.plane === 0).flatMap((s) => inside(s, 5800.3, -900.3)).length).toBe(7);
  });

  it(`${L}: přesah, který do krytiny nezasahuje, se nedělí`, () => {
    // Zadní rovina 4 je společná a u hřebene nižší střechy se ořízne vždy (V2-1, overlap-ridge.test.ts).
    const front = (list: readonly RoofSolid[]) => list.filter((s) => s.plane !== 4);
    for (const [a, b] of [
      [45, 45],
      [30, 45],
    ] as const)
      expect(front(house(a, b, 500, undefined, cut))).toEqual(front(house(a, b, 500)));
  });
});

/** Úsečky hran střechy ve 3D. */
const edges3d: (m: Model, r: Roof) => [Vec3, Vec3][] = (m, r) => {
  const e = roofSolids3d(m, r).flatMap((s) => s.edges ?? []);
  const at = (i: number): Vec3 => ({ x: e[i]!, y: e[i + 1]!, z: e[i + 2]! });
  return Array.from({ length: e.length / 6 }, (_, i) => [at(i * 6), at(i * 6 + 3)]);
};

describe(`${L}: hrany ve 3D a rozsah konce přesahu (kontrola rozdílu)`, () => {
  it(`${L}: ve 3D nezůstane obrys přesahu tam, kde přesah skončil, ani čára dělení v líci štítu`, () => {
    const all = houseOf(45, 30, 1000, undefined, edges3d);
    const roof0 = houseOf(45, 30, 1000, undefined, cut).filter((s) => s.plane === 0);
    // Vnější hrana přesahu roviny 0 (x = 7000) začíná až tam, kde začíná její těleso, ne u okapu (y = −1000).
    const outer = (ps: readonly Vec3[]) => ps.filter((q) => Math.abs(q.x - 7000) < 1 && q.y < 3000);
    const from = Math.min(...outer(roof0.flatMap((s) => [...s.top, ...s.bottom])).map((q) => q.y));
    expect(from).toBeGreaterThan(-900);
    expect(Math.min(...outer(all.flat()).map((q) => q.y))).toBeCloseTo(from, 0);
    // Krytina přesahu navazuje na krytinu střechy: v líci štítu (x = 6000) na ní dělicí čára není.
    const top = Math.max(...roof0.map((s) => s.layer));
    const seam = roof0
      .filter((s) => s.layer === top)
      .flatMap((s) => s.top)
      .filter((q) => Math.abs(q.x - 6000) < 0.5);
    expect(seam.length).toBeGreaterThan(1);
    const onSeam = all.filter(([a, b]) =>
      [a, b].every((p) => seam.some((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.5)),
    );
    expect(onSeam.filter(([a, b]) => Math.max(a.y, b.y) > from + 100)).toEqual([]);
  });
});
