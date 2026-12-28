// Plocha podlahy pro výkaz (Revit: podlaha se odečte tam, kde ji prořízne stěna): ruční podlaha přes více
// místností leží i pod příčkami – výkaz plochy a objemu odečte půdorys stěn, které stojí na podlaží
// (stejné stěny, jako ohraničují místnosti). Podlaha vázaná na místnost vede od líce k líci, stěny pod
// ní nejsou. Nosná deska se neodečítá (stěny na ní stojí).
import { difference, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { floorSolids, footLevel } from '../room/hanging.ts';
import { slabArea } from './geometry.ts';
import type { Slab } from './types.ts';

/** Půdorys stěn, které z ruční podlahy pro výkaz ubírají; u jiné desky prázdné. */
export function slabWallShapes(model: Model, s: Slab): readonly (readonly Vec2[])[] {
  if (s.slabFunction !== 'floor' || s.link?.kind === 'room') return [];
  const walls = boundingWalls(model, s.storeyId, s.status, s.variant);
  return floorSolids(model, walls, footLevel(model, s.storeyId));
}

/** Plocha desky pro výkaz (mm²): u ruční podlahy bez půdorysu stěn, jinak plocha obrysu minus ostrovy. */
export function slabScheduleArea(model: Model, s: Slab, walls = slabWallShapes(model, s)): number {
  if (!walls.length) return slabArea(s);
  const base = planePolygon(s.outline).map((p) => ({ ...p, holes: [...p.holes, ...(s.holes ?? [])] }));
  return polygonsArea(difference(base, walls));
}
