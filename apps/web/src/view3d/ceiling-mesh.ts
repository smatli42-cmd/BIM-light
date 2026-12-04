// Síť vrstvy napojeného stropu podkroví (jádro slab-roof/) s otvory (půdní schody, prostup; pokyn uživatele
// 2026-12-01): vodorovný spodní a horní líc minus otvory (triangulace s dírami), boky po pokosu z jádra
// a svislé stěny otvorů přes celou tloušťku vrstvy. Otvor se ořízne na část, která leží v obou lících.
import polygonClipping, { type MultiPolygon, type Ring } from 'polygon-clipping';
import { ShapeUtils, Vector2 } from 'three';
import type { Vec2, Vec3 } from '@bim-light/core';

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
    const v2 = (pts: Vec2[]) => pts.map((p) => new Vector2(p.x, p.y));
    return ShapeUtils.triangulateShape(v2(outer), holes.map(v2)).map(([i, j, k]) => {
      const at = (q: number): Vec3 => ({ ...(all[q] as Vec2), z });
      return facing([at(i as number), at(j as number), at(k as number)], n);
    });
  });
}

/** Svislé stěny otvoru (normála do otvoru, ven z tělesa). */
function walls(hole: readonly Vec2[], z0: number, z1: number): Tri[] {
  const cx = hole.reduce((s, p) => s + p.x, 0) / hole.length;
  const cy = hole.reduce((s, p) => s + p.y, 0) / hole.length;
  return hole.flatMap((p, i) => {
    const q = hole[(i + 1) % hole.length] as Vec2;
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const n = { x: cx - m.x, y: cy - m.y, z: 0 };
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
function sides(bottom: readonly Vec3[], top: readonly Vec3[]): Tri[] {
  return bottom.flatMap((b0, m) => {
    const j = (m + 1) % bottom.length;
    const [b1, t0, t1] = [bottom[j], top[m], top[j]] as [Vec3, Vec3, Vec3];
    return [
      [b0, b1, t1],
      [b0, t1, t0],
    ] as Tri[];
  });
}

/** Trojúhelníky vrstvy napojeného stropu [x, y, z, …] s vyříznutými otvory. */
export function ceilingLayerMesh(
  bottom: readonly Vec3[],
  top: readonly Vec3[],
  holes: readonly (readonly Vec2[])[],
): number[] {
  const z0 = bottom[0]?.z ?? 0;
  const z1 = top[0]?.z ?? 0;
  const [B, T] = [[[ring(bottom)]] as MultiPolygon, [[ring(top)]] as MultiPolygon];
  let cut: MultiPolygon = [];
  try {
    const inner = polygonClipping.intersection(B, T);
    const parts = holes.map((h) => polygonClipping.intersection(inner, [[ring(h)]]));
    const [first, ...rest] = parts;
    cut = first ? polygonClipping.union(first, ...rest) : [];
  } catch {
    cut = [];
  }
  const minus = (s: MultiPolygon) => (cut.length ? polygonClipping.difference(s, cut) : s);
  const tris = [
    ...face(minus(T), z1, true),
    ...face(minus(B), z0, false),
    ...sides(bottom, top),
    ...cut.flatMap((p) => (p[0] ? walls(open(p[0]), z0, z1) : [])),
  ];
  return tris.flatMap((t) => t.flatMap((p) => [p.x, p.y, p.z]));
}
