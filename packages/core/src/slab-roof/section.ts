// Napojený strop podkroví v řezu (pokyn uživatele 2026-12-01): úseky čáry řezu v prodlouženém obrysu
// (bez ostrovů a otvorů v desce) × vrstvy odspodu, každá plocha oříznutá pokosem se střechou (joint.ts)
// v souřadnicích výkresu (u, z). Stejný materiál jako ve střeše se v řezu slije bez čáry (cut-lines.ts).
import { planePolygon, rect } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { SectionRange } from '../section/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { slabPlan } from '../slab/plan.ts';
import type { Slab } from '../slab/types.ts';
import type { HalfSpace } from './joint.ts';
import { slabRoofJoints } from './joint.ts';
import { slabLayers } from './layers.ts';
import { ceilingKeeps, ceilingSolids, stretchedOutline } from './solids.ts';
import { solidsSilhouette } from '../roof/projection.ts';
import type { Projected } from '../section/projection.ts';

/** Poloprostor jako funkce (u, z) v úseku s hloubkou d0: lineární, ≥ 0 = uvnitř. */
function inSection(f: SectionFrame, d0: number, h: HalfSpace) {
  const at = (u: number) => {
    const p = atFrame(f, u, d0);
    return h.n.x * p.x + h.n.y * p.y;
  };
  const c = at(0);
  const a = at(1) - c;
  return (q: Vec2) => c + a * q.x + h.n.z * q.y - h.k;
}

/** Ořez konvexního mnohoúhelníku (u, z) jednou podmínkou (Sutherland–Hodgman). */
function clip(poly: readonly Vec2[], g: (q: Vec2) => number): Vec2[] {
  const out: Vec2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec2;
    const [gp, gq] = [g(p), g(q)];
    if (gp >= 0) out.push(p);
    if (gp >= 0 !== gq >= 0) {
      const t = gp / (gp - gq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  });
  return out;
}

/** Řezané vrstvy napojeného stropu; null = strop napojený není (kreslí se běžně, section/cut.ts). */
export function ceilingCut(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] | null {
  const joints = slabRoofJoints(model, slab);
  if (!joints.length) return null;
  const plan = slabPlan(model, { ...slab, outline: stretchedOutline(slab.outline, joints) });
  const rings = plan.flatMap((p) => [p.outer, ...p.holes]);
  let z = slabLevels(model, slab).bottom;
  return slabLayers(model, slab).flatMap((layer, i) => {
    const z0 = z;
    z += layer.thickness;
    const keeps = ceilingKeeps(joints, i);
    return f.parts.flatMap((part) =>
      lineIntervals({ ...f, parts: [part] }, rings).flatMap(([u0, u1]) => {
        const poly = keeps.reduce<Vec2[]>(
          (pts, h) => (pts.length >= 3 ? clip(pts, inSection(f, part.d0, h)) : pts),
          rect(u0, z0, u1, z),
        );
        if (poly.length < 3) return [];
        const shapes = cropToRange(planePolygon(poly), range);
        if (!shapes.length) return [];
        return [
          {
            elementId: slab.id,
            materialId: layer.materialId,
            core: layer.function === 'core',
            fn: layer.function,
            layer: i,
            shapes,
            band: horizontal(u0, u1, z0, layer.thickness),
          } satisfies CutPiece,
        ];
      }),
    );
  });
}

/** Napojený strop za řezem: průmět těles vrstev (zakryje pokos střechy za ním); null = nenapojený. */
export function ceilingProjection(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  range: SectionRange | null,
): Projected | null {
  const solids = ceilingSolids(model, slab);
  if (!solids.length) return null;
  const parts = f.parts.flatMap((part) => {
    const sil = solidsSilhouette(f, part, solids);
    const shapes = sil ? cropToRange(sil.shapes, range) : [];
    return sil && shapes.length ? [{ shapes, depth: sil.depth }] : [];
  });
  if (!parts.length) return null;
  return {
    elementId: slab.id,
    depth: Math.min(...parts.map((p) => p.depth)),
    shapes: parts.flatMap((p) => p.shapes),
  };
}

/**
 * Spáry pokosu ve výkresu (u, z): úzký pás podél pokosu společných vrstev. Řezané plochy stropu a střechy
 * mají na pokosu společnou hranu, takže pohledové hrany za řezem by na ní zůstaly vidět – spára je zakryje
 * (stejný materiál přechází ze stropu do střechy plynule, bez čáry).
 */
export function ceilingSeams(model: Model, slab: Slab, f: SectionFrame): Vec2[][] {
  const joints = slabRoofJoints(model, slab);
  const zb = slabLevels(model, slab).bottom;
  return joints.flatMap((j) =>
    !j.roofKeep
      ? []
      : f.parts.flatMap((part) => {
          const g = inSection(f, part.d0, j.roofKeep as HalfSpace);
          const a = g({ x: 1, y: 0 }) - g({ x: 0, y: 0 });
          if (Math.abs(a) < 1e-9) return [];
          const uAt = (z: number) => -g({ x: 0, y: z }) / a;
          const [p, q] = [
            { x: uAt(zb), y: zb },
            { x: uAt(j.zoneZ), y: j.zoneZ },
          ];
          const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          const n = { x: ((q.y - p.y) / l) * 0.6, y: (-(q.x - p.x) / l) * 0.6 };
          return [
            [
              { x: p.x - n.x, y: p.y - n.y },
              { x: p.x + n.x, y: p.y + n.y },
              { x: q.x + n.x, y: q.y + n.y },
              { x: q.x - n.x, y: q.y - n.y },
            ],
          ];
        }),
  );
}
