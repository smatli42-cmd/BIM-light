// Pata stěny stojící na střeše v rohu se stěnou, která jde od podlahy (boční zeď vikýře a čelo v líci fasády, nález
// 1. 1. 2027): pod šikminou boční zeď není, takže tam čelo pokračuje rovně až do kraje. V tloušťce čela má boční zeď
// vodorovný spodek v nejnižším bodě střechy, aby mezi nimi nezbyl klín. Jen výpočet, nic se neukládá.
import { clipRect, difference, planePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { cheekOffset } from '../roof/cheek-strips.ts';
import { wallFootprint } from './footprint.ts';
import { openHoles } from './open-holes.ts';
import type { Prism } from './prisms.ts';
import { flatPlane, roofTopsideOf, steepOf, zAt } from './underside.ts';

/** Nejnižší bod (mm nad ±0) stěny `other` stojící na střeše v tloušťce stěny `wall`; null = o takový roh nejde. */
export function footBeside(model: Model, other: Wall, wall: Wall): number | null {
  if (!other.roofBase || wall.roofBase) return null;
  const { roofBase } = other;
  const corner = clipRect(planePolygon(wallFootprint(model, wall)), wallFootprint(model, other));
  const zs = roofTopsideOf(model, roofBase.roofId).flatMap((f) =>
    clipRect(corner, f.polygon).flatMap((p) =>
      p.outer.map((q) => zAt(f, q) + cheekOffset(model, roofBase, steepOf(f))),
    ),
  );
  return zs.length ? Math.min(...zs) : null;
}

/** Hranoly stěny stojící na střeše s vodorovnou patou v rozích se stěnami od podlahy. */
export function onCornerFeet(model: Model, wall: Wall, prisms: readonly Prism[]): Prism[] {
  const feet = joinedWalls(model, wall).flatMap((id: Id) => {
    const next = model.elements[id] as Wall;
    const z = footBeside(model, wall, next);
    return z === null ? [] : [{ z, polygon: wallFootprint(model, next) }];
  });
  return feet.reduce<Prism[]>((list, f) => list.flatMap((p) => lowered(p, f)), [...prisms]);
}

function lowered(p: Prism, foot: { z: number; polygon: readonly Vec2[] }): Prism[] {
  if (!p.base) return [p];
  const made = (polys: ReturnType<typeof clipRect>, more: object): Prism[] =>
    polys.flatMap(openHoles).map((q) => ({ ...p, ...more, polygon: q.outer }));
  const own = planePolygon(p.polygon);
  const inside = clipRect(own, foot.polygon);
  if (!inside.length) return [p];
  const base = flatPlane(Math.max(foot.z, p.bottom));
  return [...made(inside, { base }), ...made(difference(own, [foot.polygon]), {})];
}
