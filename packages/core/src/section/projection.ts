// Prvky za rovinou řezu do hloubky pohledu (pohledové hrany, rozhodnutí 19) a celý pohled (fasáda):
// část prvku v pásmu pohledu (od čáry do hloubky) se promítne na rovinu výkresu jako plocha (u, z).
// Stěna = šířka v pohledu × výška stěny minus otvory (otvor má tvar okna; okno samo kreslí window/section-proj.ts),
// deska = šířka × tloušťka. Plocha slouží ke kresbě obrysu i k zakrývání prvků dál (occlude.ts).
import { clipRect, difference, planePolygon, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismRise, prismSilhouette } from '../wall-roof/section.ts';
import type { ViewMark } from '../window/view-marks.ts';
import { fillOpeningShape } from '../window/section-proj.ts';
import { cutsOpening } from '../window/section-cut.ts';
import { cropToRange, slabPlan } from './cut.ts';
import { ceilingProjection } from '../slab-roof/section.ts';
import { partZone, toFrame, type SectionFrame } from './frame.ts';
import { frontDepth, zonePlan, zoneRings, type FrontDepth } from './front.ts';
import type { PointDepth } from './surface-depth.ts';
import type { SectionRange } from './types.ts';
import { slopedSlabSilhouette } from '../flat-roof/section.ts';

export interface Projected {
  readonly elementId: Id;
  /** Nejbližší bod prvku za rovinou (mm). */
  readonly depth: number;
  readonly shapes: readonly PlanePolygon[];
  /** Hloubka předního líce v místě u (svislé prvky – stěna, deska); bez ní platí `depth` všude. */
  readonly front?: FrontDepth;
  /** Hloubka v bodě výkresu (šikmá rovina střechy, trám – surface-depth.ts); přednost před `front`. */
  readonly at?: PointDepth;
  /** Hloubka, ve které stěna pod střechou dosáhne výšky bodu (štít viděný z boku) – occlude.ts. */
  readonly rise?: PointDepth;
  /**
   * Plocha, kterou prvek zakrývá vše za sebou, když není stejná jako kreslená: okno v pohledu na fasádu je
   * neprůhledné i ve skle (fronta-nalezu-2 DP-15).
   */
  readonly cover?: readonly PlanePolygon[];
  /** Značky okna (otevírání, kování) a hrana okapu střechy – čáry se zakrytím jako hrany. */
  readonly marks?: readonly ViewMark[];
  /** Těleso ze sítě (item/section.ts) – zakrývání hran na obrysu, section/occlude.ts. */
  readonly solid?: boolean;
  /** Rovina střechy (index okapové hrany) – povrchová šrafa krytiny (navrh-povrchove-srafy 6). */
  readonly plane?: number;
}

/** Tolerance (mm): plochy v jedné hloubce leží v jednom líci. */
export const FACE_TOL = 1;

interface Extent {
  readonly u0: number;
  readonly u1: number;
  readonly depth: number;
}

/** Rozsah u a nejbližší hloubka části půdorysu v pásmu pohledu; null = mimo pásmo. */
export function extentInZone(f: SectionFrame, plan: readonly PlanePolygon[]): Extent | null {
  // Zalomený řez: každý úsek má své pásmo od své roviny; hloubka se měří od roviny úseku.
  const pts = f.parts.flatMap((part) =>
    clipRect(plan, partZone(f, part))
      .flatMap((p) => p.outer)
      .map((p) => {
        const q = toFrame(f, p);
        return { u: q.u, d: q.d - part.d0 };
      }),
  );
  if (!pts.length) return null;
  const us = pts.map((p) => p.u);
  const u0 = Math.min(...us);
  const u1 = Math.max(...us);
  if (u1 - u0 < 1e-3) return null;
  return { u0, u1, depth: Math.max(0, Math.min(...pts.map((p) => p.d))) };
}

const loops = (outlines: readonly (readonly Vec2[])[]): PlanePolygon[] =>
  outlines.flatMap((o) => (o.length >= 3 ? planePolygon(o) : []));

/**
 * Otvory stěny v pohledu: část půdorysu otvoru v pásmu × výška otvoru – jen otvor, který prorazí přední
 * líc stěny (hlášení uživatele 2026-11-28: okno ve stěně viděné z boku prořízlo její čelo).
 */
function openingRects(model: Model, wall: Wall, f: SectionFrame, front: FrontDepth): Vec2[][] {
  return openingsOf(model, wall.id).flatMap((o) => {
    const footprint = openingFootprint(model, o, wall);
    // Otvor proříznutý rovinou napříč stěnou: za rovinou je ostění (líc stěny), ne průhled (řez oknem).
    if (cutsOpening(f, wall, o, footprint)) return [];
    const rings = zoneRings(f, loops([footprint]));
    const e = extentInZone(f, loops([footprint]));
    if (!e) return [];
    const u = (e.u0 + e.u1) / 2;
    if (frontDepth(rings)(u) > front(u) + FACE_TOL) return [];
    const shaped = fillOpeningShape(model, o, f);
    if (shaped) return [shaped];
    const { bottom, top } = openingLevels(model, o, wall);
    return [rect(e.u0, bottom, e.u1, top)];
  });
}

export function wallProjection(
  model: Model,
  wall: Wall,
  f: SectionFrame,
  range: SectionRange | null,
): Projected | null {
  const g = wallGeometry(model, wall, Number.NEGATIVE_INFINITY);
  const e = extentInZone(f, loops(g.outlines));
  if (!e) return null;
  const front = frontDepth(zoneRings(f, loops(g.outlines)));
  const h = wallHeight(model, wall);
  // Stěna pod střechou (střechy S3): obrys hranolů pod rovinami střechy (štít).
  // Jen část za rovinou řezu: štít rozříznutý rovinou má v pohledu výšku, jakou má za ní (fronta DP-12).
  const behind = wall.roofAttach || wall.roofBase ? zonePlan(f, loops(g.outlines)) : [];
  const prisms = wallLayerPrisms(model, wall, behind, h.bottom, h.flatTop);
  const body = prisms
    ? clipRect(prismSilhouette(prisms, f), rect(e.u0, h.bottom - 1, e.u1, h.top + 1))
    : planePolygon(rect(e.u0, h.bottom, e.u1, h.top));
  const shapes = cropToRange(difference(body, openingRects(model, wall, f, front)), range);
  const rise = prisms ? { rise: prismRise(prisms, f) } : {};
  return shapes.length ? { elementId: wall.id, depth: e.depth, shapes, front, ...rise } : null;
}

export function slabProjection(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  range: SectionRange | null,
): Projected | null {
  // Strop napojený na střechu: průmět těles po pokosu (slab-roof/section.ts).
  const joined = slab.roofJoin ? ceilingProjection(model, slab, f, range) : null;
  if (joined) return joined;
  const plan = slabPlan(model, slab);
  const e = extentInZone(f, plan);
  if (!e) return null;
  const front = frontDepth(zoneRings(f, plan));
  const lv = slabLevels(model, slab);
  const body =
    slopedSlabSilhouette(model, slab, f, e.u0, e.u1) ?? planePolygon(rect(e.u0, lv.bottom, e.u1, lv.top));
  const shapes = cropToRange(body, range);
  return shapes.length ? { elementId: slab.id, depth: e.depth, shapes, front } : null;
}
