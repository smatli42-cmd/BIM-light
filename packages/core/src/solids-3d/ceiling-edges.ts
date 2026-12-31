// Hrany napojeného stropu ve 3D: obrys spodního a horního líce, svislé spoje rohů a otvory. Vrstva složená z víc těles
// (rovina střechy protne čelo stropu uvnitř vrstvy) má hrany tam, kde se její boky lomí.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { CeilingLayer } from '../slab-roof/solids.ts';
import { matchedRing } from '../slab-roof/stacked-body.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/** Obvod plochy jako úsečky. */
const ring = (pts: readonly Vec3[]) => pts.flatMap((p, i) => flat([p, pts[(i + 1) % pts.length] as Vec3]));

/** Boky, které se lomí míň, jsou jedna plocha. */
const FLAT = Math.cos((1 * Math.PI) / 180);

/** Jednotková normála boku; null = bok nemá plochu. */
function normal([a, b, c, d]: readonly [Vec3, Vec3, Vec3, Vec3]): Vec3 | null {
  const [u, v] = [
    { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z },
    { x: d.x - b.x, y: d.y - b.y, z: d.z - b.z },
  ];
  const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
  const l = Math.hypot(n.x, n.y, n.z);
  return l < 1 ? null : { x: n.x / l, y: n.y / l, z: n.z / l };
}

/** Hrany, na kterých se lomí vnější boky těles. */
function bends(layers: readonly CeilingLayer[]): number[] {
  const edges = new Map<string, { line: readonly [Vec3, Vec3]; normals: Vec3[] }>();
  const id = (p: Vec3) => [p.x, p.y, p.z].map((v) => Math.round(v * 10)).join();
  for (const { bottom, top, inner } of layers.flatMap((l) => l.solids))
    bottom.forEach((a, i) => {
      if (inner?.[i]) return;
      const j = (i + 1) % bottom.length;
      const quad = [a, bottom[j], top[j], top[i]] as [Vec3, Vec3, Vec3, Vec3];
      const n = normal(quad);
      if (!n) return;
      quad.forEach((p, k) => {
        const q = quad[(k + 1) % 4] as Vec3;
        const [s, t] = [id(p), id(q)];
        if (s === t) return;
        const key = s < t ? `${s}/${t}` : `${t}/${s}`;
        const e = edges.get(key) ?? { line: [p, q], normals: [] };
        e.normals.push(n);
        edges.set(key, e);
      });
    });
  return [...edges.values()].flatMap(({ line, normals: [n, m] }) =>
    n && m && n.x * m.x + n.y * m.y + n.z * m.z < FLAT ? flat(line) : [],
  );
}

/** Hrany stropu `layers`; `shown` = jeho vrstvy s výřezy stěn, které mění obrys spodního a horního líce. */
export function ceilingEdges(
  layers: readonly CeilingLayer[],
  shown: readonly CeilingLayer[],
  holes: readonly (readonly Vec2[])[],
): number[] {
  const [first, last] = [layers[0], layers.at(-1)];
  if (!first || !last) return [];
  const [z0, z1] = [first.z0, last.z1];
  const at = (pts: readonly Vec2[], z: number) => ring(pts.map((q) => ({ x: q.x, y: q.y, z })));
  const loops = (face: CeilingLayer['bottom'], z: number) =>
    face.flatMap((p) => [p.outer, ...p.holes]).flatMap((r) => at(r, z));
  const [low, high] = [first.bottom[0]?.outer ?? [], last.top[0]?.outer ?? []];
  const upper = matchedRing(low, high) ?? high;
  const straight = layers.every((l) => l.solids.length <= Math.max(l.bottom.length, l.top.length));
  const joined = first.bottom.length === 1 && last.top.length === 1 && low.length === high.length;
  const corners = () =>
    low.flatMap((p, i) =>
      flat([
        { ...p, z: z0 },
        { ...(upper[i] as Vec2), z: z1 },
      ]),
    );
  return [
    ...loops(shown[0]?.bottom ?? [], shown[0]?.z0 ?? z0),
    ...loops(shown.at(-1)?.top ?? [], shown.at(-1)?.z1 ?? z1),
    ...holes.flatMap((h) => [...at(h, z0), ...at(h, z1)]),
    ...(!straight ? bends(layers) : joined ? corners() : []),
  ];
}
