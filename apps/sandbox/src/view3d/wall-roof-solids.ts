// 3D stěny připojené ke střeše (střechy S3): pásy vrstvy s otvory (slice.ts) se rozdělí podle rovin
// spodního líce střechy z jádra (wallLayerPrisms, capPrisms) – rovné části zůstanou pásy, šikmé části
// (štít, nadezdívka) jsou obecná tělesa z trojúhelníků. Jádro se jen čte (pravidla 3D proudu).
import {
  capPrisms,
  solidTriangles,
  wallLayerPrisms,
  zAt,
  baseAt,
  type Model,
  type Prism,
  type Vec2,
  type Vec3,
  type Wall,
} from '@bim-light/core';
import type { Slab } from './slice.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);
const ringPts = (r: readonly (readonly number[])[]): Vec2[] =>
  r.slice(0, -1).map(([x, y]) => ({ x: x as number, y: y as number }));

const key = (a: Vec2, b: Vec2) => {
  const k = (p: Vec2) => `${Math.round(p.x)},${Math.round(p.y)}`;
  return [k(a), k(b)].sort().join('|');
};

/** Hrany horního líce (a šikmého spodku) hranolů bez hran společných dvěma hranolům (vnitřní dělení). */
function topEdges(prisms: readonly Prism[]): number[] {
  return [
    ...rimEdges(prisms, (p, q) => zAt(p.top, q)),
    ...rimEdges(
      prisms.filter((p) => p.base),
      baseAt,
    ),
  ];
}

function rimEdges(prisms: readonly Prism[], z: (p: Prism, q: Vec2) => number): number[] {
  const count = new Map<string, number>();
  const segs: [Vec2, Vec2, Prism][] = [];
  for (const p of prisms)
    p.polygon.forEach((a, i) => {
      const b = p.polygon[(i + 1) % p.polygon.length] as Vec2;
      count.set(key(a, b), (count.get(key(a, b)) ?? 0) + 1);
      segs.push([a, b, p]);
    });
  return segs
    .filter(([a, b]) => count.get(key(a, b)) === 1)
    .flatMap(([a, b, p]) =>
      flat([
        { ...a, z: z(p, a) },
        { ...b, z: z(p, b) },
      ]),
    );
}

/**
 * Pásy vrstvy připojené stěny oříznuté střechou: `slabs` (rovné), `mesh` a `edges` (šikmé). Stěna bez
 * vazby → null. `flatTop` = vršek vrstvy mimo střechu.
 */
export function roofClippedLayer(
  model: Model,
  wall: Wall,
  slabs: readonly Slab[],
  flatTop: number,
): { slabs: Slab[]; mesh: number[]; edges: number[] } | null {
  if (!wall.roofAttach && !wall.roofBase) return null;
  const out: Slab[] = [];
  const mesh: number[] = [];
  const sloped: Prism[] = [];
  for (const s of slabs) {
    const rings = s.shape.map((poly) => ringPts(poly[0] ?? []));
    const prisms = wallLayerPrisms(model, wall, rings, s.z0, Math.min(s.z1, flatTop)) ?? [];
    const cap = capPrisms(prisms, s.z1);
    for (const r of cap.flat)
      out.push({
        z0: s.z0,
        z1: s.z1,
        shape: [[[...r, r[0] as Vec2].map((p) => [p.x, p.y] as [number, number])]],
      });
    for (const p of cap.sloped) {
      const bottom = p.polygon.map((q) => ({ ...q, z: baseAt(p, q) }));
      const top = p.polygon.map((q) => ({ ...q, z: Math.max(baseAt(p, q), zAt(p.top, q)) }));
      for (const t of solidTriangles({ bottom, top })) mesh.push(...flat(t));
      sloped.push(p);
    }
  }
  return { slabs: out, mesh, edges: topEdges(sloped) };
}
