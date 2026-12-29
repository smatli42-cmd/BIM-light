// Povrchové šrafy v půdorysu (navrh-povrchove-srafy 5, P3; přepisy P5): plochy viditelné shora pod rovinou
// řezu – horní líc desky bez místnosti (terasa, chodník) a rovina střechy (surface-pattern/faces.ts). Deska:
// vzor podél nejdelší hrany obrysu od jejího začátku (tabulka 6.1), bez místností a půdorysu stěn. Střecha: rovina promítnutá shora (řady
// tašek rovnoběžně s okapem, zhuštěné podle sklonu), jen část pod rovinou řezu a mimo otvory ve střeše.
import { clipRect, difference, type PlanePolygon } from '../covering/polygon.ts';
import type { Segment } from '../covering/clip-line.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { planViewFace, toFace, toView, type ViewFace } from '../section/surface-faces.ts';
import { slabCutRelation } from '../slab/draw.ts';
import { wallCovers } from '../slab/plan-hidden.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { ItemLine } from '../style/items/types.ts';
import { elementFaces, facePlace, mayHavePattern, type ElementFace } from '../surface-pattern/faces.ts';
import { patternSegments } from '../surface-pattern/lines.ts';
import { surfacePatternOf } from '../surface-pattern/material.ts';
import { categoryState } from './effective.ts';
import type { View } from './types.ts';

const lines = (
  segs: readonly Segment[],
  map: (p: Vec2) => Vec2,
  stroke: Stroke,
  elementId: Id,
): Primitive[] =>
  segs.map((s) => ({
    kind: 'line',
    points: [map(s.a), map(s.b)],
    closed: false,
    stroke,
    source: { elementId, role: 'povrchová šrafa' },
  }));

interface PlanContext {
  readonly model: Model;
  readonly view: View;
  /** Místnosti, půdorys stěn a střecha pod řezem – zakrývají horní líc desky. */
  readonly covers: () => (readonly Vec2[])[];
  readonly roofFaces: (roof: Roof) => PlanFace[];
}

/** Plocha prvku v půdorysu s viditelnou částí v (u, v). */
interface PlanFace {
  readonly face: ElementFace;
  readonly view: ViewFace;
  readonly polys: PlanePolygon[];
}

/** Vzor plochy v půdorysu jako čáry. */
function faceLines(model: Model, scale: number, p: PlanFace, item: ItemLine | null, id: Id): Primitive[] {
  const pattern = surfacePatternOf(model, p.face.appearanceId, item, scale);
  if (!pattern) return [];
  const segs = patternSegments(p.polys, pattern.hatch, facePlace(p.face, pattern));
  return lines(segs, (q) => toView(p.view, q), pattern.stroke, id);
}

function slabPatterns(c: PlanContext, s: Slab): Primitive[] {
  const { model, view } = c;
  if (!mayHavePattern(model, s) || slabCutRelation(model, s, view.cutPlane) !== 'below') return [];
  const g = resolveGraphics(model.display, view, elementFacts(model, s));
  if (!g.effect.visible) return [];
  const item = g.item('slab.surfacePattern');
  return elementFaces(model, s).flatMap((face) => {
    // Bez vzoru není co ořezávat: odečtení všech místností a stěn podlaží je z celé kresby nejdražší.
    if (!surfacePatternOf(model, face.appearanceId, item, view.scale)) return [];
    const v = planViewFace(face);
    const polys = difference(
      [...face.region],
      c.covers().map((r) => r.map((q) => toFace(v, q))),
    );
    return faceLines(model, view.scale, { face, view: v, polys }, item, s.id);
  });
}

/** Pod okapem a nad hřebenem daleko – obdélník „vše pod v“. */
const FAR = 1e7;

/** Roviny střechy v půdorysu – jen část pod rovinou řezu (otvory odečte už plocha prvku). */
function roofPlanFaces(model: Model, view: View, roof: Roof): PlanFace[] {
  const cut = (model.storeys[roof.storeyId]?.elevation ?? 0) + view.cutPlane;
  return elementFaces(model, roof).map((face) => {
    const below = (cut - face.origin.z) / face.ev.z;
    const rect = [
      { x: -FAR, y: -FAR },
      { x: FAR, y: -FAR },
      { x: FAR, y: below },
      { x: -FAR, y: below },
    ];
    return { face, view: planViewFace(face), polys: clipRect([...face.region], rect) };
  });
}

function roofPatterns(c: PlanContext, roof: Roof): Primitive[] {
  const { model, view } = c;
  if (!mayHavePattern(model, roof)) return [];
  const g = resolveGraphics(model.display, view, elementFacts(model, roof));
  if (!g.effect.visible) return [];
  const item = g.item('roof.surfacePattern');
  return c.roofFaces(roof).flatMap((p) => faceLines(model, view.scale, p, item, roof.id));
}

/** Povrchové šrafy půdorysu (desky bez místnosti, střechy podlaží pohledu). */
export function drawPlanSurfacePatterns(model: Model, view: View, log?: SkipLog): Primitive[] {
  const main = <T extends { storeyId: Id; variant: { kind: string } }>(e: T) =>
    e.storeyId === view.storeyId && e.variant.kind === 'main';
  const slabs = categoryState(model.display, view, 'slab').visible ? allSlabs(model).filter(main) : [];
  const roofs = categoryState(model.display, view, 'roof').visible ? allRoofs(model).filter(main) : [];
  const faces = new Map<Id, PlanFace[]>();
  const roofFaces = (r: Roof) =>
    faces.get(r.id) ?? faces.set(r.id, roofPlanFaces(model, view, r)).get(r.id) ?? [];
  let covered: (readonly Vec2[])[] | null = null;
  // Horní líc desky zakrývají místnosti, stěny a střecha pod rovinou řezu.
  const covers = () =>
    (covered ??= [
      ...[...allRoomGeometry(model, view.storeyId).values()]
        .filter((r) => r.outline.length)
        .map((r) => r.outline),
      ...wallCovers(model, view).flatMap((w) => w.outlines),
      ...roofs.flatMap((r) =>
        roofFaces(r).flatMap((p) => p.polys.map((g) => g.outer.map((q) => toView(p.view, q)))),
      ),
    ]);
  const c: PlanContext = { model, view, covers, roofFaces };
  return [
    ...slabs.flatMap(each(log, 'slab', (s: Slab) => slabPatterns(c, s))),
    ...roofs.flatMap(each(log, 'roof', (r: Roof) => roofPatterns(c, r))),
  ];
}
