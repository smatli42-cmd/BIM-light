// Ořez dílce skříně rovinou střechy (nábytek N1b, šikmina – vzor 3b): konvexní těleso dílce se ořízne
// poloprostorem pod spodním lícem střechy (z ≤ rovina). Dílce zůstávají v datech obdélníkové, ořez je jen
// odvozená geometrie (základ 4 – geometrie k hostiteli); čte ji 3D, půdorys a seznam dílců.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { outward } from '../stair/prism.ts';
import { buildingUnderside, zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';

const EPS = 0.5;

/** Kladné = bod pod rovinou (zůstává). */
const below = (pl: ZPlane, p: Vec3) => zAt(pl, p) - p.z;

/** Ořez mnohoúhelníku poloprostorem pod rovinou; vrátí zbytek a body na řezu. */
function clipFace(f: readonly Vec3[], pl: ZPlane, cut: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  f.forEach((a, i) => {
    const b = f[(i + 1) % f.length] as Vec3;
    const [sa, sb] = [below(pl, a), below(pl, b)];
    if (sa >= -EPS) out.push(a);
    if (sa >= -EPS ? sb < -EPS : sb >= -EPS) {
      const t = sa / (sa - sb);
      const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
      out.push(q);
      cut.push(q);
    }
  });
  return out;
}

/** Body řezu seřazené kolem těžiště (víko ořezu); méně než 3 různé body = žádné víko. */
function capOf(pts: readonly Vec3[]): Vec3[] | null {
  const uniq = pts.filter(
    (p, i) => pts.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < EPS) === i,
  );
  if (uniq.length < 3) return null;
  const c = uniq.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y, z: s.z + p.z }), { x: 0, y: 0, z: 0 });
  const k = 1 / uniq.length;
  const cen = { x: c.x * k, y: c.y * k };
  return [...uniq].sort(
    (p, q) => Math.atan2(p.y - cen.y, p.x - cen.x) - Math.atan2(q.y - cen.y, q.x - cen.x),
  );
}

/** Konvexní těleso oříznuté poloprostorem pod rovinou; null = celé nad rovinou. */
export function clipBelow(faces: readonly (readonly Vec3[])[], pl: ZPlane): Vec3[][] | null {
  if (untouched(faces, pl)) return faces.map((f) => [...f]);
  const cut: Vec3[] = [];
  const kept = faces.map((f) => clipFace(f, pl, cut)).filter((f) => f.length >= 3);
  if (!kept.length) return null;
  const cap = capOf(cut);
  return outward(cap ? [...kept, cap] : kept);
}

/** Roviny spodního líce střech, které zasahují nad půdorys dílce. */
export function roofFacesOver(model: Model, storeyId: string, footprint: readonly Vec2[]): RoofFace[] {
  const faces = buildingUnderside(model, storeyId);
  if (!faces.length) return [];
  const xs = footprint.map((p) => p.x);
  const ys = footprint.map((p) => p.y);
  const probe: Vec2[] = [
    ...footprint,
    { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: ys.reduce((a, b) => a + b, 0) / ys.length },
  ];
  return faces.filter(
    (f) =>
      probe.some((p) => pointInPolygon(p, f.polygon)) || f.polygon.some((q) => pointInPolygon(q, footprint)),
  );
}

const untouched = (faces: readonly (readonly Vec3[])[], pl: ZPlane) =>
  faces.every((f) => f.every((p) => below(pl, p) >= -EPS));

/**
 * Těleso oříznuté všemi rovinami nad ním (spodní líc sedlové střechy = nejnižší z rovin); `cut` = některá
 * rovina těleso opravdu seřízla. Celé nad střechou = null.
 */
export function clipByRoof(
  faces: readonly (readonly Vec3[])[],
  planes: readonly ZPlane[],
): { faces: Vec3[][]; cut: boolean } | null {
  let cur: Vec3[][] = faces.map((f) => [...f]);
  let cut = false;
  for (const pl of planes) {
    if (untouched(cur, pl)) continue;
    const next = clipBelow(cur, pl);
    if (!next) return null;
    [cur, cut] = [next, true];
  }
  return { faces: cur, cut };
}
