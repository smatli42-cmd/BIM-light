// Podbití přesahu střechy (pokyn uživatele 2026-12-01, návrh P2): tělesa pod krokvemi jen v přesahu, okap
// a štít zvlášť podle typu střechy. Rovnoběžně = deska tloušťky t těsně pod referenční rovinou (spodní líc
// krokví) od hranice přesahu k čelu; vodorovně (jen okap) = vodorovná deska od líce zdi k čelu, horní líc
// ve výšce okapu referenční roviny. Roh přesahu patří okapu, štít bere jen pás podél štítu.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cutRoofSolids, roofHoles } from '../roof/holes.ts';
import { cutPairs } from '../roof/overlap-cut.ts';
import { overlapPairs } from '../roof/overlap-zones.ts';
import { faceAt, roofJoinPair } from '../roof/join.ts';
import { roofGeometry, type RoofGeometry, type RoofPlane } from '../roof/planes.ts';
import { roofPlaneSurfaces, type RoofSolid } from '../roof/solids.ts';
import type { Roof, Soffit } from '../roof/types.ts';
import { clipPrismAll } from '../slab-roof/clip.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { insideEdge, outsideEdge, overhangEdges, overhangOffset } from './clips.ts';
import { overhangStrips } from './strips.ts';

export interface SoffitSolid extends RoofSolid {
  readonly soffit: 'eave' | 'gable';
  /** Odsazení spodní a horní plochy kolmo k referenční rovině (pás pro šrafu v řezu). */
  readonly offsets: readonly [number, number];
}

const at = (pts: readonly Vec3[], z: number): Vec3[] => pts.map((p) => ({ x: p.x, y: p.y, z }));

function solid(
  roof: Roof,
  p: RoofPlane,
  s: Soffit,
  kind: SoffitSolid['soffit'],
  prism: { bottom: readonly Vec3[]; top: readonly Vec3[] },
  keep: HalfSpace[],
): SoffitSolid[] {
  const c = clipPrismAll(prism, keep);
  if (!c) return [];
  return [
    {
      ...c,
      elementId: roof.id,
      materialId: s.materialId as Id,
      core: false,
      plane: p.edge,
      layer: -1,
      soffit: kind,
      offsets: [-s.thickness, 0],
    },
  ];
}

/** Hranol pod krokvemi v rovině (rovnoběžně), nebo vodorovně ve výšce okapu. */
function slabOf(model: Model, roof: Roof, geo: RoofGeometry, p: RoofPlane, s: Soffit, flat: boolean) {
  if (flat) return { bottom: at(p.polygon, p.eaveZ - s.thickness), top: at(p.polygon, p.eaveZ) };
  const [bottom, top] = roofPlaneSurfaces(model, roof, geo, p.edge, [-s.thickness, 0]);
  return bottom && top ? { bottom, top } : null;
}

/** Tělesa podbití střechy (okap a štít); prázdné = typ podbití nemá. U vikýře jen nad krytinou hlavní střechy. */
export function roofSoffits(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): SoffitSolid[] {
  const o = model.roofTypes[roof.typeId]?.overhang;
  if (!o || (!o.eave && !o.gable)) return [];
  const offset = overhangOffset(model, roof);
  const j = roofJoinPair(model, roof);
  const above = j ? [faceAt(j.under === null ? j.main : { ...j.main, plane: j.under }, j.main.top)] : [];
  const all = geo.planes.flatMap((p) => {
    const { eave, gable } = overhangEdges(geo, p.edge, roof.joinRoof?.edge);
    const own = geo.edges[p.edge];
    if (!own) return [];
    const out: SoffitSolid[] = [];
    if (o.eave && eave.includes(p.edge)) {
      const slab = slabOf(model, roof, geo, p, o.eave, o.eave.placement === 'horizontal');
      if (slab) out.push(...solid(roof, p, o.eave, 'eave', slab, [outsideEdge(own, offset), ...above]));
    }
    const strips = overhangStrips(geo, p.edge).map((s) => [s.edge, [s.above]] as const);
    if (o.gable)
      for (const [g, part] of [...gable.map((i) => [i, []] as const), ...strips]) {
        const e = geo.edges[g];
        const slab = e ? slabOf(model, roof, geo, p, o.gable, false) : null;
        const keep = e ? [outsideEdge(e, offset), insideEdge(own, offset), ...part, ...above] : [];
        if (slab) out.push(...solid(roof, p, o.gable, 'gable', slab, keep));
      }
    return out;
  });
  // Nad nižší střechou končí podbití s přesahem (R2812-7). Vikýř v líci fasády přesah přeruší, podbití v něm není.
  const over = cutPairs(geo, overlapPairs(model, roof, geo), all);
  return cutRoofSolids(over, roofHoles(model, roof.id));
}
