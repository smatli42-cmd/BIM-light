// Okraje otvorů ve střeše (holes.ts): obrys otvoru na horním a spodním líci skladby té roviny, ve které
// otvor leží (3D hrany, půdorys). Úsečka, která leží uvnitř otvoru, se z kresby vypustí. Jen výpočet.
import { cross, dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { planeOf, zAt } from '../wall-roof/underside.ts';
import type { Vec3 } from '../covering/frame.ts';
import { roofHoleOutlines } from './holes.ts';
import { bodyRim } from '../roof-window/body.ts';
import { roofOpeningBodies } from '../roof-window/cut.ts';
import { roofGeometry, type RoofGeometry } from './planes.ts';
import { roofSolids, type RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

export interface RoofHoleRim {
  /** Obrys otvoru na horním líci nejvyšší vrstvy a na spodním líci nejspodnější vrstvy. */
  readonly top: readonly Vec3[];
  readonly bottom: readonly Vec3[];
  /** Rovina svislého otvoru (index okapové hrany). */
  readonly plane?: number;
}

const centroid = (p: readonly Vec2[]): Vec2 => ({
  x: p.reduce((s, q) => s + q.x, 0) / p.length,
  y: p.reduce((s, q) => s + q.y, 0) / p.length,
});

/** Okraje otvorů střechy na rovině, ve které leží střed otvoru. */
export function roofHoleRims(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): RoofHoleRim[] {
  return [...verticalRims(model, roof, geo), ...normalRims(model, roof)];
}

/** Okraje otvorů kolmo ke střeše (střešní okno): horní líc v hranolu, spodní líc v ostění. */
function normalRims(model: Model, roof: Roof): RoofHoleRim[] {
  return roofOpeningBodies(model, roof.id).flatMap((b) => {
    const top = bodyRim(b, b.frame.offsets.at(-1) ?? 0);
    const bottom = bodyRim(b, b.frame.offsets[0] ?? 0);
    return top && bottom ? [{ top, bottom }] : [];
  });
}

function verticalRims(model: Model, roof: Roof, geo: RoofGeometry): RoofHoleRim[] {
  const holes = roofHoleOutlines(model, roof.id);
  if (!holes.length) return [];
  const solids = roofSolids(model, roof, geo);
  const last = Math.max(0, ...solids.map((s) => s.layer));
  return holes.flatMap((h) => {
    const c = centroid(h);
    const low = solids.find((s) => s.layer === 0 && pointInPolygon(c, s.bottom));
    const high = solids.find((s) => s.layer === last && s.plane === low?.plane);
    const pb = low && planeOf(low.bottom);
    const pt = high && planeOf(high.top);
    if (!pb || !pt) return [];
    return [
      {
        top: h.map((q) => ({ ...q, z: zAt(pt, q) })),
        bottom: h.map((q) => ({ ...q, z: zAt(pb, q) })),
        plane: low.plane,
      },
    ];
  });
}

/** Části úsečky a→b mimo konvexní otvor (proti směru hodin). */
export function outsideHole(a: Vec2, b: Vec2, hole: readonly Vec2[]): [Vec2, Vec2][] {
  let t0 = 0;
  let t1 = 1;
  const d = sub(b, a);
  for (let i = 0; i < hole.length; i++) {
    const p = hole[i] as Vec2;
    const q = hole[(i + 1) % hole.length] as Vec2;
    const n = { x: -(q.y - p.y), y: q.x - p.x };
    const num = dot(n, sub(a, p));
    const den = dot(n, d);
    if (Math.abs(den) < 1e-12) {
      if (num < 0) return [[a, b]];
      continue;
    }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t1 - t0 < 1e-9) return [[a, b]];
  const at = (t: number): Vec2 => ({ x: a.x + d.x * t, y: a.y + d.y * t });
  const out: [Vec2, Vec2][] = [];
  if (t0 > 1e-9) out.push([a, at(t0)]);
  if (t1 < 1 - 1e-9) out.push([at(t1), b]);
  return out;
}

/** Menší zásah otvoru přes okraj roviny je jen zaokrouhlení (mm). */
const MIN = 1;

/** Jde úsečka vnitřkem konvexního otvoru? Dotyk a souběh s jeho okrajem (vikýř až na hřeben) ne. */
function runsInside(a: Vec2, b: Vec2, hole: readonly Vec2[]): boolean {
  const out = outsideHole(a, b, hole);
  const from = out.find(([p]) => p === a)?.[1] ?? a;
  const to = out.find(([, q]) => q === b)?.[0] ?? b;
  if (out.some(([p, q]) => p === a && q === b) || dist(from, to) < MIN) return false;
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  return hole.every((p, i) => {
    const q = hole[(i + 1) % hole.length] as Vec2;
    return cross(sub(q, p), sub(mid, p)) / (dist(p, q) || 1) > MIN;
  });
}

/** Roviny, jejichž okraj (okap, štít, hřeben, nároží) svislý otvor přeruší: výřez až za okap, otvor přes hřeben. */
export function planesCrossedByHole(
  solids: readonly Pick<RoofSolid, 'plane' | 'bottom' | 'top'>[],
  holes: readonly (readonly Vec2[])[],
): number[] {
  const crossed = (ring: readonly Vec3[]) =>
    ring.some((a, i) => holes.some((h) => runsInside(a, ring[(i + 1) % ring.length] as Vec3, h)));
  return holes.length ? solids.filter((s) => crossed(s.bottom) || crossed(s.top)).map((s) => s.plane) : [];
}
