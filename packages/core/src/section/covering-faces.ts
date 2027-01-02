// Líce stěn s úpravami povrchů v řezu a pohledu (H1c): které stěny řez ukazuje, jejich viditelná část (bez
// řezaných a bližších prvků – jako povrchové šrafy) a převod roviny plochy (u, v) do výkresu. Společné pro
// spárořez (covering-joints.ts) a barvu úprav (covering-fills.ts).
import type { SurfaceFrame, Vec3 } from '../covering/frame.ts';
import { difference, intersectPolys, type PlanePolygon } from '../covering/polygon.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { coveredBy, coveringWalls } from './covered.ts';
import type { ProjItem } from './draw-fills.ts';
import { toFrame, type SectionFrame } from './frame.ts';
import { coversAll, withoutInner } from './inner-rings.ts';
import type { CutItem } from './items.ts';
import { coverRings, ringsOf } from './pieces.ts';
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
  /** Viditelná část malé plochy na stěně: průnik s obrysem stěny bez řezaných a bližších prvků, které plochu
   * obdélníkem zasáhnou – výsledek jako průnik se `seen`, ale bez ořezu celé stěny (barva úprav). */
  clip(wallId: string, polys: readonly PlanePolygon[]): PlanePolygon[];
}

interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
function boxOf(pts: readonly Vec2[]): Box {
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
/** Přichycení na 0,01 mm: téměř shodné souřadnice (plocha úpravy přesně na hraně bližšího prvku) jinak
 * knihovnu polygon-clipping zdrží o sekundy (ukázka dum: 4 ořezy po 2–7 s). */
const snap = (r: readonly Vec2[]): Vec2[] =>
  r.map((q) => ({ x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 }));
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

interface RingBox {
  readonly ring: readonly Vec2[];
  readonly box: Box;
}
function ringBox(ring: readonly Vec2[]): RingBox {
  countWork('sectionRingBox');
  return { ring, box: boxOf(ring) };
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
  // Obálky obrysů prvků se počítají jednou na výkres, ne pro každou malovanou plochu znovu.
  const cutBoxes = cutRings.map(ringBox);
  const solid = coveringWalls(items);
  const covers = new Map<ProjItem, readonly RingBox[]>();
  const coversOf = (q: ProjItem) => {
    const hit = covers.get(q) ?? coverRings(q).map(ringBox);
    covers.set(q, hit);
    return hit;
  };
  const clip = (wallId: string, polys: readonly PlanePolygon[]) => {
    const pts = polys.flatMap((g) => g.outer);
    const box = boxOf(pts);
    return (walls.get(wallId) ?? []).flatMap((p) => {
      // Úprava příčky celá za fasádou: ořez by nenechal nic.
      if (coveredBy(solid, pts, p.depth)) return [];
      const onWall = intersectPolys(polys, p.shapes);
      if (onWall.length === 0) return [];
      const nearer = items.filter((q) => q !== p && q.depth < p.depth).flatMap(coversOf);
      const cuts = [...cutBoxes, ...nearer].filter((r) => overlaps(box, r.box)).map((r) => snap(r.ring));
      const own = onWall.map((q) => ({ outer: snap(q.outer), holes: q.holes.map(snap) }));
      return coversAll(cuts, own) ? [] : difference(own, withoutInner(cuts));
    });
  };
  return { rooms, has: (id): id is string => !!id && walls.has(id), seen, clip };
}
