// Napojený strop podkroví v řezu (pokyn uživatele 2026-12-01): úseky čáry řezu v prodlouženém obrysu
// (bez ostrovů a otvorů v desce) × vrstvy odspodu, každá plocha oříznutá pokosem se střechou (joint.ts)
// v souřadnicích výkresu (u, z). Stejný materiál jako ve střeše se v řezu slije bez čáry (cut-lines.ts).
import { insideRing } from '../covering/clip-line.ts';
import { planePolygon, rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { SectionRange } from '../section/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { slabCutRings } from '../slab/plan.ts';
import type { Slab } from '../slab/types.ts';
import { slabCutsByWalls } from '../junction/slab-wall.ts';
import { cutLevels, type CutLevel } from './cut-levels.ts';
import type { HalfSpace } from './joint.ts';
import { slabRoofJoints } from './joint.ts';
import { slabLayers } from './layers.ts';
import { ceilingKeeps } from './layer-body.ts';
import { isLayeredCeiling, layerPlans, openedCeiling } from './solids.ts';
import { ceilingPlan, withoutHoles, type CeilingPlan } from './zones.ts';
import { solidsSilhouette } from '../roof/projection.ts';
import { bodyDepth } from '../section/body-depth.ts';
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

/** Plochy jedné vrstvy (z0–z1) v úseku řezu: části stropu oříznuté svými rovinami, u stropu do L spojené. */
function layerShapes(
  plan: CeilingPlan,
  layer: number,
  levels: readonly CutLevel[],
  f: SectionFrame,
  part: SectionPart,
): { u0: number; u1: number; outer: PlanePolygon[] }[] {
  const whole = levels.flatMap(({ from, to, rings }) =>
    plan.zones.map((z) => ({ zone: rings.length ? withoutHoles(z, rings) : z, z0: from, z1: to })),
  );
  const cut = whole.flatMap(({ zone, z0, z1 }) => {
    const keeps = ceilingKeeps(zone.joints, layer);
    const rings = zone.polygons.flatMap((p) => [p.outer, ...p.holes]);
    return lineIntervals({ ...f, parts: [part] }, rings).flatMap(([u0, u1]) => {
      const poly = keeps.reduce<Vec2[]>(
        (pts, h) => (pts.length >= 3 ? clip(pts, inSection(f, part.d0, h)) : pts),
        rect(u0, z0, u1, z1),
      );
      return poly.length < 3 ? [] : [{ u0, u1, poly }];
    });
  });
  if (!plan.split && levels.length === 1 && !levels[0]?.rings.length)
    return cut.map(({ u0, u1, poly }) => ({ u0, u1, outer: planePolygon(poly) }));
  return unionRings(cut.map((c) => snapRing(c.poly))).map((p) => {
    const us = p.outer.map((q) => q.x);
    return { u0: Math.min(...us), u1: Math.max(...us), outer: [p] };
  });
}

/** Řezané vrstvy napojeného stropu; null = strop napojený není (kreslí se běžně, section/cut.ts). */
export function ceilingCut(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] | null {
  const planOf = layerPlans(model, slab);
  if (!planOf) return null;
  const holes = slabCutRings(model, slab);
  const walls = slabCutsByWalls(model, slab.id);
  let z = slabLevels(model, slab).bottom;
  return slabLayers(model, slab).flatMap((layer, i) => {
    const z0 = z;
    z += layer.thickness;
    const whole = planOf(i);
    const plan = { ...whole, zones: whole.zones.map((x) => withoutHoles(x, holes)) };
    return f.parts.flatMap((part) =>
      layerShapes(plan, i, cutLevels(walls, z0, z), f, part).flatMap(({ u0, u1, outer }) => {
        const shapes = cropToRange(outer, range);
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
  // Výřez stěny z boku vidět není (vyplňuje ho stěna sama).
  // Otvor přes okraj stropu je vidět i v pohledu, otvor uvnitř z boku ne.
  const solids = openedCeiling(model, slab, slabCutRings(model, slab)).layers.flatMap((l) => l.solids);
  if (!solids.length) return null;
  const parts = f.parts.flatMap((part) => {
    const sil = solidsSilhouette(f, part, solids);
    const shapes = sil ? cropToRange(sil.shapes, range) : [];
    return sil && shapes.length ? [{ shapes, depth: sil.depth, faces: sil.faces }] : [];
  });
  if (!parts.length) return null;
  return {
    elementId: slab.id,
    depth: Math.min(...parts.map((p) => p.depth)),
    shapes: parts.flatMap((p) => p.shapes),
    // Šikmý konec pod střechou je dál než čelo: hloubku určí plošky těles, jinak by strop prosvítal před krytinou.
    body: bodyDepth(parts.flatMap((p) => p.faces)),
  };
}

/** Úzký pás podél úsečky p–q (na koncích delší o `over`), který zakryje pohledové hrany na spáře. */
function strip(a: Vec2, b: Vec2, over = 0): Vec2[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const e = { x: ((b.x - a.x) / l) * over, y: ((b.y - a.y) / l) * over };
  const [p, q] = [
    { x: a.x - e.x, y: a.y - e.y },
    { x: b.x + e.x, y: b.y + e.y },
  ];
  const n = { x: ((q.y - p.y) / l) * 0.6, y: (-(q.x - p.x) / l) * 0.6 };
  return [
    { x: p.x - n.x, y: p.y - n.y },
    { x: p.x + n.x, y: p.y + n.y },
    { x: q.x + n.x, y: q.y + n.y },
    { x: q.x - n.x, y: q.y - n.y },
  ];
}

/** Spáry stropu po vrstvách se stěnou, která do něj sahá: boky a vršek stěny kreslí jen hranice vrstev. */
export function ceilingWallSeams(model: Model, slab: Slab, f: SectionFrame): Vec2[][] {
  if (!isLayeredCeiling(model, slab)) return [];
  return slabCutsByWalls(model, slab.id).flatMap((c) =>
    f.parts.flatMap((part) =>
      lineIntervals({ ...f, parts: [part] }, [c.footprint]).flatMap(([a, b]) => [
        strip({ x: a, y: c.bottom }, { x: a, y: c.top }, 1),
        strip({ x: b, y: c.bottom }, { x: b, y: c.top }, 1),
        strip({ x: a, y: c.top }, { x: b, y: c.top }, 1),
      ]),
    ),
  );
}

/**
 * Spáry pokosu ve výkresu (u, z): úzký pás podél pokosu společných vrstev. Řezané plochy stropu a střechy
 * mají na pokosu společnou hranu, takže pohledové hrany za řezem by na ní zůstaly vidět – spára je zakryje
 * (stejný materiál přechází ze stropu do střechy plynule, bez čáry).
 */
export function ceilingSeams(model: Model, slab: Slab, f: SectionFrame): Vec2[][] {
  const joints = slabRoofJoints(model, slab);
  if (!joints.length) return [];
  const zb = slabLevels(model, slab).bottom;
  // Strop rozdělený podle rovin má pokos jen pod svou rovinou, ne v prodloužení přes druhé křídlo.
  const { split } = ceilingPlan(model, slab, joints);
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
          if (split && !insideRing(atFrame(f, (p.x + q.x) / 2, part.d0), j.region)) return [];
          return [strip(p, q)];
        }),
  );
}
