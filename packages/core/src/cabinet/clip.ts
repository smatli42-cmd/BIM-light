// Ořez dílce skříně rovinou střechy (nábytek N1b, šikmina – vzor 3b): konvexní těleso dílce se ořízne
// poloprostorem pod spodním lícem střechy (z ≤ rovina). Dílce zůstávají v datech obdélníkové, ořez je jen
// odvozená geometrie (základ 4 – geometrie k hostiteli); čte ji 3D, půdorys a seznam dílců.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { convexParts } from '../stair/polyline.ts';
import { outward, p3, prism } from '../stair/prism.ts';
import { roofPrisms } from '../wall-roof/prisms.ts';
import { zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';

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
      // Roh do tolerance za rovinou: řez vede jím, ne prodloužením hrany mimo dílec.
      const t = Math.min(1, Math.max(0, sa / (sa - sb)));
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
  if (faces.every((f) => f.every((p) => below(pl, p) >= -EPS))) return faces.map((f) => [...f]);
  const cut: Vec3[] = [];
  const kept = faces.map((f) => clipFace(f, pl, cut)).filter((f) => f.length >= 3);
  if (!kept.length) return null;
  const cap = capOf(cut);
  return outward(cap ? [...kept, cap] : kept);
}

const untouched = (faces: readonly (readonly Vec3[])[], pl: ZPlane) =>
  faces.every((f) => f.every((p) => below(pl, p) >= -EPS));

const box = (ring: readonly Vec2[], z0: number, z1: number) =>
  prism(
    ring.map((p) => p3(p, z0)),
    ring.map((p) => p3(p, z1)),
  );

const area = (ring: readonly Vec2[]) => Math.abs(signedArea(ring));

/** Kvádr dílce pod střechou: kusy konvexních těles; `cut` = střecha z dílce něco ubrala. */
export interface RoofCut {
  readonly pieces: Vec3[][][];
  readonly cut: boolean;
}

/**
 * Kvádr (půdorys `ring`, z0 … z1) oříznutý spodním lícem střech. Půdorys se rozdělí podle ploch střechy
 * stejně jako stěna pod střechou (wall-roof/prisms.ts) a každý kus se ořízne jen rovinou své plochy – platí
 * i pro úžlabí (střecha tam není nejnižší z rovin). Mimo střechu zůstane kvádr celý.
 */
export function clipBoxByRoof(
  ring: readonly Vec2[],
  z0: number,
  z1: number,
  faces: readonly RoofFace[],
): RoofCut {
  const whole = box(ring, z0, z1);
  if (!faces.length) return { pieces: [whole], cut: false };
  const parts = roofPrisms(faces, [ring], z0, z1, 0);
  let cut = Math.abs(parts.reduce((s, p) => s + area(p.polygon), 0) - area(ring)) > 1;
  const pieces: Vec3[][][] = [];
  for (const p of parts)
    for (const q of convexParts(p.polygon)) {
      const solid = box(q, z0, z1);
      if (untouched(solid, p.top)) pieces.push(solid);
      else {
        cut = true;
        const kept = clipBelow(solid, p.top);
        if (kept) pieces.push(kept);
      }
    }
  // Bez ořezu jedno těleso (kusy podle ploch střechy by ve 3D ukázaly zbytečné švy).
  return cut ? { pieces, cut } : { pieces: [whole], cut };
}
