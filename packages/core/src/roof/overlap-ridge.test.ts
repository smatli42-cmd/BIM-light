// Dům s odskokem, dva zbylé prostupy ze zkoušky vydání 2: přesah štítu společné zadní roviny u hřebene nižší
// střechy (V2-1) a přesah, který překlene úzký prostřední díl až nad třetí, nejnižší střechu (V2-2).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { vec } from '../geometry/index.ts';
import { roofSolids3d } from '../solids-3d/roof-solids.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { endedAreas, overlapPairs } from './overlap-zones.ts';
import { roofGeometry } from './planes.ts';
import { roofSolids, roofSolidsCut, solidTriangles, type RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

const g = { kind: 'gable', slope: 45, overhang: 1000 };
const s = (slope: number) => ({ kind: 'slope', slope, overhang: 1000 });

function house(outline: readonly (readonly [number, number])[], edges: readonly object[]) {
  const f = fixture();
  const points = outline.map(([x, y]) => vec(x, y));
  const place = { storeyId: f.storeyId, typeId: 'roof-type-tiles-240', outline: points, edges };
  const [id] = f.run('roof.create', place);
  const roof = f.model.elements[id!] as Roof;
  return {
    m: f.model,
    roof,
    whole: roofSolids(f.model, roof),
    cut: roofSolidsCut(f.model, roof, undefined, false),
  };
}
/** Vysoká část x < 6000, nižší vpravo; zadní rovina 4 je společná, hřeben nižší střechy leží v y ≈ 5255. */
const step = (low = 30, back = 45) =>
  house(
    [[0, 0], [6000, 0], [6000, 500], [12000, 500], [12000, 8000], [0, 8000]], // prettier-ignore
    [s(45), g, s(low), g, s(back), g],
  );
/** Prostřední díl široký 700 mm je užší než přesah 1000 mm. */
const narrow = (mid = 40, low = 30) =>
  house(
    [[0, 0], [6000, 0], [6000, 300], [6700, 300], [6700, 600], [12000, 600], [12000, 8000], [0, 8000]], // prettier-ignore
    [s(45), g, s(mid), g, s(low), g, s(45), g],
  );

const triangles = new WeakMap<RoofSolid, [Vec3, Vec3, Vec3][]>();
/** Úseky výšky, ve kterých je svislice v bodě (x, y) uvnitř tělesa. */
function inside(b: RoofSolid, x: number, y: number): [number, number][] {
  if (!triangles.has(b)) triangles.set(b, solidTriangles(b));
  const zs = triangles.get(b)!.flatMap(([p, q, r]) => {
    const den = (q.y - r.y) * (p.x - r.x) + (r.x - q.x) * (p.y - r.y);
    if (Math.abs(den) < 1e-9) return [];
    const u = ((q.y - r.y) * (x - r.x) + (r.x - q.x) * (y - r.y)) / den;
    const v = ((r.y - p.y) * (x - r.x) + (p.x - r.x) * (y - r.y)) / den;
    return u < 0 || v < 0 || u + v > 1 ? [] : [u * p.z + v * q.z + (1 - u - v) * r.z];
  });
  zs.sort((p, q) => p - q);
  return zs.flatMap((z, i) => (i % 2 ? [[zs[i - 1]!, z] as [number, number]] : []));
}
type Area = readonly [x0: number, x1: number, y0: number, y1: number];
const D = 20;
const columns = ([x0, x1, y0, y1]: Area) =>
  Array.from({ length: Math.floor((x1 - x0) / D) * Math.floor((y1 - y0) / D) }, (_, i) => {
    const n = Math.floor((x1 - x0) / D);
    return [x0 + (i % n) * D + 0.3, y0 + Math.floor(i / n) * D + 0.7] as const;
  });
/** Objem prostupu dvou rovin (litry). */
function both(list: readonly RoofSolid[], p: number, q: number, area: Area) {
  const [up, low] = [p, q].map((i) => list.filter((b) => b.plane === i)) as [RoofSolid[], RoofSolid[]];
  const depth = columns(area).reduce((sum, [x, y]) => {
    const w = low.flatMap((b) => inside(b, x, y));
    const a = w.length ? up.flatMap((b) => inside(b, x, y)) : [];
    return sum + a.reduce((t, [a0, a1]) => t + w.reduce((r, [b0, b1]) => r + Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)), 0), 0); // prettier-ignore
  }, 0);
  return (depth * D * D) / 1e6;
}
/** Největší svislá mezera uvnitř skladby (mm). */
const gap = (list: readonly RoofSolid[], area: Area) =>
  Math.max(
    ...columns(area).map(([x, y]) => {
      const z = list.flatMap((b) => inside(b, x, y)).sort((a, b) => a[0] - b[0]);
      let [top, most] = [z[0]?.[1] ?? 0, z.length ? 0 : Infinity];
      for (const [z0, z1] of z) [most, top] = [Math.max(most, z0 - top), Math.max(top, z1)];
      return most;
    }),
  );
const sound = (ps: readonly Vec3[]) =>
  ps.every((p) => [p.x, p.y, p.z].every(Number.isFinite)) && signedArea(ps) > 0;
const SHARED = 'fronta V2-1';
const NARROW = 'fronta V2-2';

describe(`${SHARED}: přesah štítu společné zadní roviny u hřebene nižší střechy`, () => {
  for (const [low, back] of [
    [30, 45],
    [40, 45],
    [45, 35],
  ] as const)
    it(`${SHARED}: sklony ${low}° a ${back}° – vrstvy se neprostupují a u hřebene nezůstane díra`, () => {
      const { whole, cut } = step(low, back);
      const ridge = Math.max(...whole.filter((b) => b.plane === 2).flatMap((b) => b.top.map((p) => p.y)));
      const strip: Area = [5900, 7100, ridge - 1200, ridge + 200];
      expect(both(whole, 4, 2, strip)).toBeGreaterThan(20);
      expect(both(cut, 4, 2, strip)).toBeLessThan(0.1);
      expect(gap(cut, [5900, 7100, ridge - 40, ridge + 200])).toBeLessThan(1);
      for (const b of cut) expect([sound(b.top), sound(b.bottom)]).toEqual([true, true]);
    });

  it(`${SHARED}: zadní rovina se vedle přesahu nezmění a plocha krytiny ve výkazu sedí s tělesem`, () => {
    const { m, roof, whole, cut } = step();
    const beside: Area = [7200, 12800, 5000, 5600];
    const depth = (list: readonly RoofSolid[]) =>
      columns(beside).map(([x, y]) => list.filter((b) => b.plane === 4).reduce((t, b) => t + inside(b, x, y).reduce((r, [a, z]) => r + z - a, 0), 0)); // prettier-ignore
    const [before, after] = [depth(whole), depth(cut)];
    expect(Math.max(...after.map((d, i) => Math.abs(d - before[i]!)))).toBeLessThan(0.01);
    // Úsek přesahu, který skončil (pruh u hřebene × 1 m), odečítá výkaz i půdorys stejně, jako ubylo krytiny.
    const last = Math.max(...cut.map((b) => b.layer));
    const tiles = (list: readonly RoofSolid[]) =>
      list.filter((b) => b.plane === 4 && b.layer === last).reduce((t, b) => t + signedArea(b.top), 0);
    const geo = roofGeometry(m, roof);
    const outline = geo.planes.find((p) => p.edge === 4)!.polygon;
    const gone = endedAreas(overlapPairs(m, roof, geo), 4, outline);
    const lost = tiles(whole) - tiles(cut);
    expect(lost).toBeGreaterThan(20_000);
    expect(gone).toHaveLength(1);
    expect(Math.abs(signedArea(gone[0]!))).toBeGreaterThan(20_000);
    expect(gone[0]!.every((q) => q.x > 5999 && q.x < 7001 && q.y > 5100 && q.y < 5400)).toBe(true);
  });

  it(`${SHARED}: ve 3D není v rovině zadní střechy dělicí čára`, () => {
    const { m, roof } = step();
    const e = roofSolids3d(m, roof).flatMap((b) => b.edges ?? []);
    const seams = Array.from(
      { length: e.length / 6 },
      (_, i) => e.slice(i * 6, i * 6 + 6) as number[],
    ).filter(
      ([x0, y0, , x1, y1]) =>
        Math.abs(x0! - x1!) < 1 &&
        x0! > 5990 &&
        x0! < 7010 &&
        Math.max(y0!, y1!) > 5400 &&
        Math.abs(y0! - y1!) > 0.1,
    );
    expect(seams).toEqual([]);
  });
});

describe(`${NARROW}: přesah nad třetí, nejnižší střechou`, () => {
  for (const [mid, low] of [
    [40, 30],
    [30, 40],
    [30, 45],
  ] as const)
    it(`${NARROW}: prostřední díl užší než přesah, sklony ${mid}° a ${low}° – střechy se neprostupují`, () => {
      const { whole, cut } = narrow(mid, low);
      const front: Area = [6500, 7100, -1000, 3000];
      if (low < mid) expect(both(whole, 0, 4, front)).toBeGreaterThan(5);
      expect(both(cut, 0, 4, front)).toBeLessThan(0.1);
      expect(both(cut, 0, 2, [5900, 7100, -1000, 3000])).toBeLessThan(0.1);
      for (const q of [2, 4]) expect(both(cut, 6, q, [5900, 7800, 3000, 5600])).toBeLessThan(0.1);
      // Žádný bod se při napojení v hřebeni neposunul mimo střechu.
      const xs = cut.flatMap((b) => [...b.top, ...b.bottom].map((p) => p.x));
      expect([Math.min(...xs), Math.max(...xs)].map(Math.round)).toEqual([-1000, 13000]);
      for (const b of cut) expect([sound(b.top), sound(b.bottom)]).toEqual([true, true]);
    });
});

describe(`${SHARED}: natočený a zrcadlený dům`, () => {
  const L = [[0, 0], [6000, 0], [6000, 500], [12000, 500], [12000, 8000], [0, 8000]] as const; // prettier-ignore
  const volume = (list: readonly RoofSolid[]) =>
    list.reduce(
      (sum, b) => sum + solidTriangles(b).reduce((t, [p, q, r]) => t + (p.x * (q.y * r.z - q.z * r.y) - p.y * (q.x * r.z - q.z * r.x) + p.z * (q.x * r.y - q.y * r.x)) / 6e9, 0), // prettier-ignore
      0,
    );
  const edges = [s(45), g, s(30), g, s(45), g];
  const straight = volume(house(L, edges).cut);

  it(`${SHARED}: dům natočený o 25° má tělesa téhož objemu`, () => {
    const [c, n] = [Math.cos(0.4363), Math.sin(0.4363)];
    const turned = house(L.map(([x, y]) => [c * x - n * y, n * x + c * y] as const), edges); // prettier-ignore
    expect(Math.abs(volume(turned.cut) - straight)).toBeLessThan(0.001);
  });

  it(`${SHARED}: zrcadlený dům (nižší střecha vlevo) má tělesa téhož objemu`, () => {
    // Obrácené pořadí bodů: hrana k spojuje původní body 5 − k a 4 − k.
    const mirrored = [...L].reverse().map(([x, y]) => [-x, y] as const);
    const order = [4, 3, 2, 1, 0, 5].map((k) => edges[k]!);
    expect(Math.abs(volume(house(mirrored, order).cut) - straight)).toBeLessThan(0.001);
  });
});
