// Oplechování koruny atiky v pohledu a za rovinou řezu (zkušební stavby 6-5): tytéž hranoly jako řez, půdorys,
// 3D a IFC (copingShape), promítnuté jako konvexní tělesa – plech zakryje korunu stěny pod sebou.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { convexProjection, type ConvexSolid } from '../section/convex-solids.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import type { Wall } from '../wall/types.ts';
import { copingShape, type CopingPrism, type CopingShape } from './coping.ts';

/** Hranol plechu jako těleso: spodek, vršek a boky s normálou ven (půdorys je proti směru hodin). */
function prismSolid(s: CopingShape, pr: CopingPrism): ConvexSolid {
  const at = (dz: number) => pr.quad.map((p): Vec3 => ({ x: p.x, y: p.y, z: s.z(p) + dz }));
  const [low, high] = [at(pr.from), at(pr.to)];
  const sides = low.map((p, i) => {
    const j = (i + 1) % low.length;
    return [p, low[j], high[j], high[i]] as Vec3[];
  });
  return { faces: [[...low].reverse(), high, ...sides] };
}

/** Oplechování stěny viditelné za rovinou řezu nebo v pohledu (bez čar mezi plechem a okapním nosem). */
export function copingProjection(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const s = wall.coping ? copingShape(model, wall) : null;
  if (!s) return [];
  const solids = s.prisms.map((pr) => prismSolid(s, pr));
  return convexProjection(wall.id, solids, f, range, () => ({ material: s.materialId })).map((p) => ({
    ...p,
    sheet: true,
  }));
}
