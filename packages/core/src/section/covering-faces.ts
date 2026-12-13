// Líce stěn s úpravami povrchů v řezu a pohledu (H1c): které stěny řez ukazuje, jejich viditelná část (bez
// řezaných a bližších prvků – jako povrchové šrafy) a převod roviny plochy (u, v) do výkresu. Společné pro
// spárořez (covering-joints.ts) a barvu úprav (covering-fills.ts).
import type { SurfaceFrame, Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { ProjItem } from './draw-fills.ts';
import { toFrame, type SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { ringsOf } from './pieces.ts';
import { visibleShapes } from './surface-patterns.ts';
import type { ViewFace } from './surface-faces.ts';

/** Pod tímto zkrácením je líc skoro z boku – nekreslí se (jako povrchové šrafy). */
const EDGE_ON = 0.05;
const xy = (p: Vec3): Vec2 => ({ x: p.x, y: p.y });

/** Rovinný líc natočený k divákovi → převod (u, v) do výkresu; oblouková stěna a líc z boku = null. */
export function viewFace(frame: SurfaceFrame, f: SectionFrame): ViewFace | null {
  if (frame.kind !== 'plane' || dot(xy(frame.normal), f.look) > -EDGE_ON) return null;
  return {
    o: { x: toFrame(f, xy(frame.origin)).u, y: frame.origin.z },
    a: { x: dot(xy(frame.u), f.right), y: frame.u.z },
    b: { x: dot(xy(frame.v), f.right), y: frame.v.z },
  };
}

export interface WallFaces {
  /** Místnosti (hlavní varianta) z podlaží zobrazených stěn. */
  readonly rooms: readonly Room[];
  has(wallId: string | undefined): wallId is string;
  /** Viditelná část stěny ve výkresu (mezipaměť na výkres). */
  seen(wallId: string): PlanePolygon[];
}

/** Stěny v pohledu řezu a jejich viditelné části; null = řez žádnou stěnu neukazuje. */
export function sectionWallFaces(
  model: Model,
  items: readonly ProjItem[],
  cut: readonly CutItem[],
): WallFaces | null {
  const walls = new Map<string, ProjItem[]>();
  for (const p of items)
    if (model.elements[p.elementId]?.category === 'wall')
      walls.set(p.elementId, [...(walls.get(p.elementId) ?? []), p]);
  if (walls.size === 0) return null;
  const cutRings = cut.flatMap((c) => c.pieces.flatMap((p) => ringsOf(p.shapes)));
  const cache = new Map<string, PlanePolygon[]>();
  const seen = (wallId: string) => {
    const hit = cache.get(wallId);
    if (hit) return hit;
    const out = (walls.get(wallId) ?? []).flatMap((p) => visibleShapes(p, items, cutRings));
    cache.set(wallId, out);
    return out;
  };
  // Úpravy se počítají jen pro místnosti podlaží zobrazených stěn (plochy a obklady jsou drahé).
  const storeys = new Set([...walls.keys()].map((id) => model.elements[id]?.storeyId));
  const rooms = Object.values(model.rooms).filter(
    (r) => r.variant.kind === 'main' && storeys.has(r.storeyId),
  );
  return { rooms, has: (id): id is string => !!id && walls.has(id), seen };
}
