// Prvky za rovinou řezu do hloubky pohledu (pohledové hrany, rozhodnutí 19) a celý pohled (fasáda):
// část prvku v pásmu pohledu (od čáry do hloubky) se promítne na rovinu výkresu jako plocha (u, z).
// Stěna = šířka v pohledu × výška stěny minus otvory (otvor má tvar okna; okno samo kreslí window/section-proj.ts),
// deska = šířka × tloušťka. Plocha slouží ke kresbě obrysu i k zakrývání prvků dál (occlude.ts).
import {
  clipRect,
  difference,
  planePolygon,
  rect,
  unionAll,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingsOf } from '../opening/geometry.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { onLining } from '../roof/cheek-strips.ts';
import { wallBodyPrisms } from '../wall-roof/attach.ts';
import { prismRise, prismSilhouette } from '../wall-roof/section.ts';
import type { ViewMark } from '../window/view-marks.ts';
import { bandEdges, mergeBodies, viewBands, type ViewBand } from './band-view.ts';
import { cornerMarks } from './corners.ts';
import { openingInView } from '../reveal/view.ts';
import { cutsOpening } from '../window/section-cut.ts';
import { cropToRange, slabPlan } from './cut.ts';
import { ceilingProjection } from '../slab-roof/section.ts';
import { isLayeredCeiling } from '../slab-roof/solids.ts';
import type { SectionFrame } from './frame.ts';
import { slantedHole, type ViewHole } from './slanted-hole.ts';
import { raisedLayers } from './raised-layers.ts';
import { frontDepth, zonePlan, zoneRings, type FrontDepth } from './front.ts';
import type { PieceFace } from './smooth-seams.ts';
import type { BodyDepth } from './body-depth.ts';
import type { PointDepth, RiseDepth } from './surface-depth.ts';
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
  /** Hloubka po ploškách těles (rovina střechy skloněná napříč pohledem – body-depth.ts); místo `at`. */
  readonly body?: BodyDepth;
  /** Hloubka, ve které stěna pod střechou dosáhne výšky bodu (štít viděný z boku) – occlude.ts. */
  readonly rise?: RiseDepth;
  /**
   * Plocha, kterou prvek zakrývá vše za sebou, když není stejná jako kreslená: okno v pohledu na fasádu je
   * neprůhledné i ve skle (fronta-nalezu-2 DP-15).
   */
  readonly cover?: readonly PlanePolygon[];
  /** Značky okna (otevírání, kování) a hrana okapu střechy – čáry se zakrytím jako hrany. */
  readonly marks?: readonly ViewMark[];
  /** Kus složeného tělesa (schodiště): přední ploška v bodě – plynulé hrany se nekreslí (smooth-seams.ts). */
  readonly face?: PieceFace;
  /** Těleso ze sítě (item/section.ts) – zakrývání hran na obrysu, section/occlude.ts. */
  readonly solid?: boolean;
  /** Oplechování koruny stěny – se svou stěnou se zakrývá jako jiný prvek (section/occlude.ts). */
  readonly sheet?: boolean;
  /** Střecha, na jejímž obložení stojí boční zeď vikýře (roof/cheek-strips.ts): pata a konec obložení jsou jeden líc. */
  readonly lined?: Id;
  /** Rovina střechy (index okapové hrany) – povrchová šrafa krytiny (navrh-povrchove-srafy 6). */
  readonly plane?: number;
}

/** Tolerance (mm): plochy v jedné hloubce leží v jednom líci. */
export const FACE_TOL = 1;

interface Extent {
  /** Oddělené úseky u zleva doprava. */
  readonly spans: readonly (readonly [number, number])[];
  readonly depth: number;
}

/**
 * Rozsahy u části půdorysu v pásmu pohledu a její nejbližší hloubka; null = mimo pásmo. Oddělené části (ramena
 * desky do U, stěna před rovinou prostředního úseku) mají každá svůj rozsah – mezera mezi nimi se nekreslí.
 */
export function extentInZone(f: SectionFrame, plan: readonly PlanePolygon[]): Extent | null {
  // Zalomený řez: každý úsek má své pásmo od své roviny; hloubka se měří od roviny úseku.
  const rings = zoneRings(f, plan).filter((r) => r.length);
  const spans = rings
    .map((r): [number, number] => [Math.min(...r.map((p) => p.u)), Math.max(...r.map((p) => p.u))])
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of spans) {
    const last = out.at(-1);
    if (last && a <= last[1] + 1e-3) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  const wide = out.filter(([a, b]) => b - a >= 1e-3);
  if (!wide.length) return null;
  return { spans: wide, depth: Math.max(0, Math.min(...rings.flat().map((p) => p.d))) };
}

const loops = (outlines: readonly (readonly Vec2[])[]): PlanePolygon[] =>
  outlines.flatMap((o) => (o.length >= 3 ? planePolygon(o) : []));

const BIG = 1e7;

/**
 * Otvory stěny v pohledu: část půdorysu otvoru v pásmu × výška otvoru – jen otvor, který prorazí přední
 * líc stěny (hlášení uživatele 2026-11-28: okno ve stěně viděné z boku prořízlo její čelo).
 */
function openingHoles(model: Model, wall: Wall, f: SectionFrame, front: FrontDepth): ViewHole[] {
  return openingsOf(model, wall.id).flatMap((o) => {
    const footprint = openingFootprint(model, o, wall);
    // Otvor proříznutý rovinou napříč stěnou: za rovinou je ostění (líc stěny), ne průhled (řez oknem).
    if (cutsOpening(f, wall, o, footprint)) return [];
    const rings = zoneRings(f, loops([footprint]));
    const e = extentInZone(f, loops([footprint]));
    if (!e) return [];
    const spans = e.spans.filter(([a, b]) => {
      const u = (a + b) / 2;
      return frontDepth(rings)(u) <= front(u) + FACE_TOL;
    });
    if (!spans.length) return [];
    const seen = openingInView(model, o, wall, f);
    if (!seen) return [slantedHole(model, o, wall, f, spans)];
    // Zalomený řez: úsek vidí jen svou část otvoru.
    const only = (ring: Vec2[]) =>
      spans.flatMap(([a, b]) => clipRect(planePolygon(ring), rect(a, -BIG, b, BIG)).map((s) => s.outer));
    return [{ hole: only(seen.hole), clear: only(seen.clear) }];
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
  const prismsOf = (b: Pick<ViewBand, 'geometry' | 'bottom' | 'flatTop'>) =>
    wallBodyPrisms(
      model,
      wall,
      wall.roofAttach || wall.roofBase ? zonePlan(f, loops(b.geometry.outlines)) : [],
      b.bottom,
      b.flatTop,
    );
  const prisms = prismsOf({ geometry: g, bottom: h.bottom, flatTop: h.flatTop });
  // Výškové pásy skladby (band-view.ts): každý svou šířkou a výškou; jedna skladba = jeden pás.
  const bands = viewBands(model, wall);
  const bodyOf = (v: ViewBand) => {
    const own = bands.length > 1 ? prismsOf(v) : prisms;
    const over = bands.length > 1 ? 0 : 1;
    const spans = bands.length > 1 ? (extentInZone(f, loops(v.geometry.outlines))?.spans ?? []) : e.spans;
    return spans.flatMap(([a, b]) =>
      own
        ? clipRect(prismSilhouette(own, f), rect(a, v.bottom - over, b, v.top + over))
        : planePolygon(rect(a, v.bottom, b, v.top)),
    );
  };
  const holes = bands.map((v) => openingHoles(v.model, v.wall, f, front));
  const top = bands.at(-1);
  const raised = top ? raisedLayers(model, wall, top, f, front) : null;
  const holed = (pick: keyof ViewHole) => {
    const minus = (body: readonly PlanePolygon[], i: number) =>
      difference(
        body,
        (holes[i] ?? []).flatMap((h) => h[pick]),
      );
    const body = mergeBodies(bands.map((v, i) => minus(bodyOf(v), i)));
    const over = raised ? minus(raised.shapes, bands.length - 1) : [];
    return cropToRange(over.length ? unionAll(body, over) : body, range);
  };
  const shapes = holed('hole');
  const rise = prisms ? { rise: prismRise(prisms, f) } : {};
  if (!shapes.length) return null;
  // Čelo ozubu a šikmina jsou plocha stěny: co je za nimi, vidět není.
  const steps = holes.some((own) => own.some((h) => h.clear !== h.hole));
  const cover = steps ? { cover: holed('clear') } : {};
  const marks = [
    ...(bands.length > 1 ? bandEdges(wall, bands, shapes, f) : []),
    ...(wall.path.kind === 'line' ? cornerMarks(front, shapes, true) : []),
    ...(raised?.marks ?? []),
  ];
  return {
    elementId: wall.id,
    depth: e.depth,
    shapes,
    ...cover,
    front: raised?.front ?? front,
    ...rise,
    ...(wall.roofBase && onLining(model, wall) && { lined: wall.roofBase.roofId }),
    marks,
  };
}

export function slabProjection(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  range: SectionRange | null,
): Projected | null {
  // Strop napojený na střechu: průmět těles po pokosu (slab-roof/section.ts).
  const joined = isLayeredCeiling(model, slab) ? ceilingProjection(model, slab, f, range) : null;
  if (joined) return joined;
  const plan = slabPlan(model, slab);
  const e = extentInZone(f, plan);
  if (!e) return null;
  const front = frontDepth(zoneRings(f, plan));
  const lv = slabLevels(model, slab);
  const body = e.spans.flatMap(
    ([a, b]) => slopedSlabSilhouette(model, slab, f, a, b) ?? planePolygon(rect(a, lv.bottom, b, lv.top)),
  );
  const shapes = cropToRange(body, range);
  if (!shapes.length) return null;
  return { elementId: slab.id, depth: e.depth, shapes, front, marks: cornerMarks(front, shapes) };
}
