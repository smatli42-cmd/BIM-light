// Tělesa napojeného stropu a ořez střechy (pokyn uživatele 2026-12-01, vzor Archicad). Strop: obrys se
// prodlouží po spádu napojených rovin (hrana nejblíž okapu se posune za okap), každá vrstva je hranol od
// spodního po horní líc oříznutý pokosem (joint.ts). Střecha: společné vrstvy roviny se oříznou pokosem,
// nad stropem zůstanou jen zbylé vrstvy. Čte 3D, řez, výkazy i IFC – jeden výpočet.
import type { Vec3 } from '../covering/frame.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { clipPrismAll, type LayerPrism } from './clip.ts';
import { slabRoofJoints, type HalfSpace, type RoofJoint } from './joint.ts';
import { slabLayers } from './layers.ts';

export interface CeilingSolid extends LayerPrism {
  readonly elementId: Id;
  readonly materialId: Id;
  readonly core: boolean;
  readonly layer: number;
}

/** Stropy napojené na střechu (s platným napojením). */
export function joinedCeilings(model: Model, roofId: Id): Slab[] {
  return Object.values(model.elements).filter(
    (e): e is Slab => e.category === 'slab' && e.roofJoin?.roofId === roofId,
  );
}

/**
 * Obrys stropu prodloužený ke střeše: vrcholy, které leží nejdál po spádu napojené roviny (hrana rovnoběžná
 * s okapem), se posunou po spádu až za okap; pokos pak strop ořízne. Strop přes střechu se jen ořízne.
 */
export function stretchedOutline(outline: readonly Vec2[], joints: readonly RoofJoint[]): Vec2[] {
  let pts = [...outline];
  for (const j of joints) {
    const proj = pts.map((p) => p.x * j.down.x + p.y * j.down.y);
    const max = Math.max(...proj);
    const move = Math.max(0, j.reach - max) + 1000;
    pts = pts.map((p, i) =>
      (proj[i] as number) > max - 1 ? { x: p.x + j.down.x * move, y: p.y + j.down.y * move } : p,
    );
  }
  return pts;
}

/** Poloprostory, které platí pro vrstvu `layer` stropu (společná vrstva jen pokos, horní i líc střechy). */
export function ceilingKeeps(joints: readonly RoofJoint[], layer: number): HalfSpace[] {
  return joints.flatMap((j) => (layer < j.shared ? [j.slabKeep] : [j.slabKeep, j.slabUpperKeep]));
}

const at = (pts: readonly Vec2[], z: number): Vec3[] => pts.map((p) => ({ x: p.x, y: p.y, z }));

/** Tělesa vrstev napojeného stropu (odspodu); prázdné = strop není napojený. */
export function ceilingSolids(model: Model, slab: Slab): CeilingSolid[] {
  const joints = slabRoofJoints(model, slab);
  if (!joints.length) return [];
  const outline = stretchedOutline(slab.outline, joints);
  let z = slabLevels(model, slab).bottom;
  return slabLayers(model, slab).flatMap((l, layer) => {
    const z0 = z;
    z += l.thickness;
    const p = clipPrismAll({ bottom: at(outline, z0), top: at(outline, z) }, ceilingKeeps(joints, layer));
    return p
      ? [{ ...p, elementId: slab.id, materialId: l.materialId, core: l.function === 'core', layer }]
      : [];
  });
}

/** Ořez střechy napojenými stropy: rovina → poloprostor, který si nechají její společné vrstvy. */
export function roofClips(model: Model, roofId: Id): { plane: number; shared: number; keep: HalfSpace }[] {
  return joinedCeilings(model, roofId).flatMap((s) =>
    slabRoofJoints(model, s).flatMap((j) =>
      j.roofKeep ? [{ plane: j.plane, shared: j.shared, keep: j.roofKeep }] : [],
    ),
  );
}

/** Ořízne společné vrstvy tělesa roviny střechy (roof/solids.ts) – vrátí null, když vrstva nad stropem zmizí. */
export function clipRoofSolid<T extends LayerPrism & { plane: number; layer: number }>(
  clips: ReturnType<typeof roofClips>,
  s: T,
): T | null {
  const hs = clips.filter((c) => c.plane === s.plane && s.layer < c.shared).map((c) => c.keep);
  if (!hs.length) return s;
  const p = clipPrismAll(s, hs);
  return p ? { ...s, ...p } : null;
}

const area2 = (pts: readonly Vec3[]) =>
  Math.abs(
    pts.reduce((s, p, i) => {
      const q = pts[(i + 1) % pts.length] as Vec3;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;

/** Výkaz napojeného stropu: plocha spodního líce (podhled, mm²) a objem vrstev (mm³); null = nenapojený. */
export function ceilingMeasures(model: Model, slab: Slab): { area: number; volume: number } | null {
  const solids = ceilingSolids(model, slab);
  const first = solids[0];
  if (!first) return null;
  const volume = solids.reduce(
    (v, s) =>
      v + ((area2(s.bottom) + area2(s.top)) / 2) * Math.abs((s.top[0]?.z ?? 0) - (s.bottom[0]?.z ?? 0)),
    0,
  );
  // Ostrovy (šachta v místnosti) ve stropu nejsou; otvory odečítá výkaz.
  const hole = (pts: readonly Vec3[]) =>
    slab.holes?.length
      ? polygonsArea(intersectPolys(planePolygon(pts), slab.holes.flatMap(planePolygon)))
      : 0;
  const lost = solids.reduce(
    (v, s) => v + ((hole(s.bottom) + hole(s.top)) / 2) * Math.abs((s.top[0]?.z ?? 0) - (s.bottom[0]?.z ?? 0)),
    0,
  );
  return { area: area2(first.bottom) - hole(first.bottom), volume: volume - lost };
}
