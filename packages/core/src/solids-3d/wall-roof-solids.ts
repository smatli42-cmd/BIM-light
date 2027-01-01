// 3D stěny připojené ke střeše (střechy S3): pásy vrstvy s otvory (slice.ts) se rozdělí podle rovin
// spodního líce střechy z jádra (wallLayerPrisms, capPrisms) – rovné části zůstanou pásy, šikmé části
// (štít, nadezdívka) jsou obecná tělesa z trojúhelníků.
import { maxOf, minOf } from '../geometry/long-list.ts';
import { cleanRing } from '../covering/clean-ring.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { Model } from '../model/types.ts';
import { solidTriangles } from '../roof/solids.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { baseAt, capPrisms, type Prism } from '../wall-roof/prisms.ts';
import { zAt } from '../wall-roof/underside.ts';
import type { Wall } from '../wall/types.ts';
import type { Slab } from './slice.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);
const ringPts = (r: readonly (readonly number[])[]): Vec2[] =>
  r.slice(0, -1).map(([x, y]) => ({ x: x as number, y: y as number }));

const key = (a: Vec3, b: Vec3) => {
  const k = (p: Vec3) => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`;
  return [k(a), k(b)].sort().join('|');
};

/** Hrany horního líce (a šikmého spodku) hranolů bez hran společných dvěma hranolům (vnitřní dělení). */
function topEdges(prisms: readonly Prism[]): number[] {
  return [
    ...rimEdges(prisms, (p, q) => zAt(p.top, q)),
    ...rimEdges(
      prisms.filter((p) => p.base || p.raised),
      baseAt,
    ),
  ];
}

function rimEdges(prisms: readonly Prism[], z: (p: Prism, q: Vec2) => number): number[] {
  const count = new Map<string, number>();
  const segs: [Vec3, Vec3][] = [];
  for (const p of prisms)
    p.polygon.forEach((q, i) => {
      const r = p.polygon[(i + 1) % p.polygon.length] as Vec2;
      const [a, b] = [
        { ...q, z: z(p, q) },
        { ...r, z: z(p, r) },
      ];
      count.set(key(a, b), (count.get(key(a, b)) ?? 0) + 1);
      segs.push([a, b]);
    });
  return segs.filter(([a, b]) => count.get(key(a, b)) === 1).flatMap(flat);
}

type Point = readonly [number, number, number];

/** Bod půdorysu leží v obrysu nebo do 1 mm od něj. */
function covers(ring: readonly Vec2[], x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i] as Vec2, ring[j] as Vec2];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
    if (Math.hypot(a.x + dx * t - x, a.y + dy * t - y) < 1) return true;
    if (a.y > y !== b.y > y && x < (dx * (y - a.y)) / dy + a.x) odd = !odd;
  }
  return odd;
}

/**
 * Hrany rovných pásů na styku se šikmou částí téže stěny jsou jen dělení tělesa na díly – ve štítu z nich
 * byly schody (fronta-nalezu-2 DP-15). Skutečný zlom koruny kreslí `topEdges`.
 */
function seamMask(prisms: readonly Prism[]): (q: Point) => boolean {
  const boxes = prisms.map((p) => {
    const [xs, ys] = [p.polygon.map((q) => q.x), p.polygon.map((q) => q.y)];
    return {
      p,
      x0: minOf(xs) - 1,
      x1: maxOf(xs) + 1,
      y0: minOf(ys) - 1,
      y1: maxOf(ys) + 1,
    };
  });
  return ([x, y, z]) =>
    boxes.some(
      ({ p, x0, x1, y0, y1 }) =>
        x > x0 &&
        x < x1 &&
        y > y0 &&
        y < y1 &&
        z >= baseAt(p, { x, y }) - 1 &&
        z <= zAt(p.top, { x, y }) + 1 &&
        covers(p.polygon, x, y),
    );
}

/** Obrys bez třísek po ořezu střechou (RD-104); samá tříska = nic. */
const tidy = (r: readonly Vec2[]): (readonly Vec2[])[] => {
  const c = cleanRing(r);
  return c ? [c] : [];
};

const tidied = (prisms: readonly Prism[]): Prism[] =>
  prisms.flatMap((x) => tidy(x.polygon).map((polygon) => ({ ...x, polygon })));

function prismMesh(p: Prism): number[] {
  const bottom = p.polygon.map((q) => ({ ...q, z: baseAt(p, q) }));
  const top = p.polygon.map((q) => ({ ...q, z: Math.max(baseAt(p, q), zAt(p.top, q)) }));
  return solidTriangles({ bottom, top }).flatMap(flat);
}

/** Těleso z hranolů nad jinou hmotou (výplň kolem pozednice) omezené vrškem `top`; null = nic nezbylo. */
export function prismsBody(
  prisms: readonly Prism[],
  top: number,
): { mesh: number[]; edges: number[]; edgeMask: (q: Point) => boolean } | null {
  const own = tidied(capPrisms(prisms, top).sloped);
  return own.length ? { mesh: own.flatMap(prismMesh), edges: topEdges(own), edgeMask: seamMask(own) } : null;
}

/**
 * Pásy vrstvy připojené stěny oříznuté střechou: `slabs` (rovné), `mesh` a `edges` (šikmé), `edgeMask` = místa
 * dělení bez hran. Stěna bez vazby → null. `flatTop` = vršek vrstvy mimo střechu.
 */
export function roofClippedLayer(
  model: Model,
  wall: Wall,
  slabs: readonly Slab[],
  flatTop: number,
): { slabs: Slab[]; mesh: number[]; edges: number[]; edgeMask: (q: Point) => boolean } | null {
  if (!wall.roofAttach && !wall.roofBase) return null;
  const out: Slab[] = [];
  const mesh: number[] = [];
  const sloped: Prism[] = [];
  for (const s of slabs) {
    const rings = s.shape.map((poly) => ringPts(poly[0] ?? []));
    const prisms = wallLayerPrisms(model, wall, rings, s.z0, Math.min(s.z1, flatTop)) ?? [];
    const cap = capPrisms(prisms, s.z1);
    for (const r of cap.flat.flatMap(tidy))
      out.push({
        z0: s.z0,
        z1: s.z1,
        shape: [[[...r, r[0] as Vec2].map((p) => [p.x, p.y] as [number, number])]],
      });
    for (const p of tidied(cap.sloped)) {
      mesh.push(...prismMesh(p));
      sloped.push(p);
    }
  }
  return { slabs: out, mesh, edges: topEdges(sloped), edgeMask: seamMask(sloped) };
}
