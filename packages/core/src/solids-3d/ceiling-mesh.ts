// Síť vrstvy napojeného stropu podkroví (jádro slab-roof/) s otvory (půdní schody, prostup; pokyn uživatele
// 2026-12-01): vodorovný spodní a horní líc minus otvory (triangulace s dírami), boky po pokosu z jádra
// a svislé stěny otvorů přes celou tloušťku vrstvy. Otvor se ořízne na část, která leží v obou lících.
import type { MultiPolygon, Ring } from 'polygon-clipping';
import { polygonClip } from '../covering/robust-clip.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { signedArea } from '../slab/geometry.ts';

type Tri = [Vec3, Vec3, Vec3];

const ring = (pts: readonly { x: number; y: number }[]): Ring => pts.map((p) => [p.x, p.y]);
const open = (r: Ring): Vec2[] => {
  const pts = r.map(([x, y]) => ({ x, y }));
  const [a, b] = [pts[0], pts.at(-1)];
  return a && b && a.x === b.x && a.y === b.y ? pts.slice(0, -1) : pts;
};

/** Trojúhelník s normálou ve směru `n` (otočí pořadí, když míří opačně). */
function facing([a, b, c]: Tri, n: Vec3): Tri {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const k = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
  return k.x * n.x + k.y * n.y + k.z * n.z >= 0 ? [a, b, c] : [a, c, b];
}

/** Vodorovný líc ve výšce z s normálou nahoru (up) nebo dolů. */
function face(shape: MultiPolygon, z: number, up: boolean): Tri[] {
  const n = { x: 0, y: 0, z: up ? 1 : -1 };
  return shape.flatMap((poly) => {
    const [outer, ...holes] = poly.map(open);
    if (!outer || outer.length < 3) return [];
    const all = [outer, ...holes].flat();
    return triangulateShape(outer, holes).map(([i, j, k]) => {
      const at = (q: number): Vec3 => ({ ...(all[q] as Vec2), z });
      return facing([at(i as number), at(j as number), at(k as number)], n);
    });
  });
}

/**
 * Svislé stěny otvoru (normála do otvoru, ven z tělesa) bez hran, za kterými otvor pokračuje v dalším dílku.
 * Strana se bere ze směru obrysu, ne od středu – u otvoru do L by se stěny u vnitřního rohu obrátily.
 */
function walls(hole: readonly Vec2[], z0: number, z1: number, skip: (mid: Vec2) => boolean): Tri[] {
  const into = Math.sign(signedArea(hole)) || 1;
  return hole.flatMap((p, i) => {
    const q = hole[(i + 1) % hole.length] as Vec2;
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    if (skip(m)) return [];
    const n = { x: (p.y - q.y) * into, y: (q.x - p.x) * into, z: 0 };
    const [a, b, c, d] = [
      { ...p, z: z0 },
      { ...q, z: z0 },
      { ...q, z: z1 },
      { ...p, z: z1 },
    ];
    return [facing([a, b, c], n), facing([a, c, d], n)];
  });
}

/** Boky tělesa vrstvy (pokos ke střeše a čela) z odpovídajících vrcholů spodní a horní plochy. */
function sides(bottom: readonly Vec3[], top: readonly Vec3[], inner: readonly boolean[]): Tri[] {
  return bottom.flatMap((b0, m) => {
    if (inner[m]) return [];
    const j = (m + 1) % bottom.length;
    const [b1, t0, t1] = [bottom[j], top[m], top[j]] as [Vec3, Vec3, Vec3];
    return [
      [b0, b1, t1],
      [b0, t1, t0],
    ] as Tri[];
  });
}

/** Leží bod na některém vnitřním boku dílku? */
function onInner(p: Vec2, r: readonly Vec3[], inner: readonly boolean[]): boolean {
  return r.some((a, i) => {
    const b = r[(i + 1) % r.length] as Vec3;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return !!inner[i] && Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l < 0.1;
  });
}

/**
 * Trojúhelníky vrstvy napojeného stropu [x, y, z, …] s vyříznutými otvory; `inner` = boky, za kterými strop
 * pokračuje dalším dílkem (bez plochy).
 */
export function ceilingLayerMesh(
  bottom: readonly Vec3[],
  top: readonly Vec3[],
  holes: readonly (readonly Vec2[])[],
  inner: readonly boolean[] = [],
): number[] {
  const z0 = bottom[0]?.z ?? 0;
  const z1 = top[0]?.z ?? 0;
  const [B, T] = [[[ring(bottom)]] as MultiPolygon, [[ring(top)]] as MultiPolygon];
  let cut: MultiPolygon = [];
  try {
    const inner = polygonClip.intersection(B, T);
    const parts = holes.map((h) => polygonClip.intersection(inner, [[ring(h)]]));
    const [first, ...rest] = parts;
    cut = first ? polygonClip.union(first, ...rest) : [];
  } catch {
    cut = [];
  }
  const minus = (s: MultiPolygon) => (cut.length ? polygonClip.difference(s, cut) : s);
  const tris = [
    ...face(minus(T), z1, true),
    ...face(minus(B), z0, false),
    ...sides(bottom, top, inner),
    ...cut.flatMap((p) => (p[0] ? walls(open(p[0]), z0, z1, (q) => onInner(q, bottom, inner)) : [])),
  ];
  return tris.flatMap((t) => t.flatMap((p) => [p.x, p.y, p.z]));
}
