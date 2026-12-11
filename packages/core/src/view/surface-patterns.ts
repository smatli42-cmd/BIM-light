// Povrchové šrafy v půdorysu (navrh-povrchove-srafy 5, etapa P3): plochy viditelné shora pod rovinou řezu –
// horní líc desky bez místnosti (terasa, chodník) a rovina střechy. Deska: vzor podél nejdelší hrany obrysu
// od jejího začátku (tabulka 6.1), bez místností a půdorysu stěn. Střecha: rovina promítnutá shora (řady
// tašek rovnoběžně s okapem, zhuštěné podle sklonu), jen část pod rovinou řezu a mimo otvory ve střeše.
import { clipRect, difference, type PlanePolygon } from '../covering/polygon.ts';
import type { Segment } from '../covering/clip-line.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofHoles } from '../roof/holes.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { roofPlaneBases, toFace, toView, type ViewFace } from '../section/surface-faces.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { slabCutRelation } from '../slab/draw.ts';
import { wallCovers } from '../slab/plan-hidden.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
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

/** Začátek a směr (°) nejdelší hrany obrysu. */
function longestEdge(outline: readonly Vec2[]): { origin: Vec2; angle: number } {
  let best = { origin: outline[0] ?? { x: 0, y: 0 }, angle: 0, len: -1 };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > best.len) best = { origin: a, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, len };
  });
  return best;
}

interface PlanContext {
  readonly model: Model;
  readonly view: View;
  /** Místnosti a půdorys stěn podlaží – zakrývají horní líc desky. */
  readonly covers: () => (readonly Vec2[])[];
  readonly roofFaces: (roof: Roof) => RoofPlanFace[];
}

function slabPatterns(c: PlanContext, s: Slab): Primitive[] {
  const { model, view } = c;
  if (slabCutRelation(model, s, view.cutPlane) !== 'below') return [];
  const g = resolveGraphics(model.display, view, elementFacts(model, s));
  if (!g.effect.visible) return [];
  const layers = slabLayers(model, s);
  const pattern = surfacePatternOf(
    model,
    layers[layers.length - 1]?.materialId ?? null,
    g.item('slab.surfacePattern'),
    view.scale,
  );
  if (!pattern) return [];
  const polys = difference([{ outer: s.outline, holes: s.holes ?? [] }], c.covers());
  const edge = longestEdge(s.outline);
  const place = { origin: edge.origin, angle: edge.angle + pattern.angle };
  return lines(patternSegments(polys, pattern.hatch, place), (p) => p, pattern.stroke, s.id);
}

/** Pod okapem a nad hřebenem daleko – obdélník „vše pod v“. */
const FAR = 1e7;

interface RoofPlanFace {
  readonly face: ViewFace;
  /** Viditelná část roviny v (u, v): pod rovinou řezu, mimo otvory ve střeše. */
  readonly polys: PlanePolygon[];
}

/** Roviny střechy v půdorysu: bod = počátek + u · okap + v · (vodorovný průmět osy v). */
function roofPlanFaces(model: Model, view: View, roof: Roof): RoofPlanFace[] {
  const cut = (model.storeys[roof.storeyId]?.elevation ?? 0) + view.cutPlane;
  const holes = roofHoles(model, roof.id);
  return roofPlaneBases(model, roof).map((r) => {
    const face: ViewFace = { materialId: r.materialId, o: r.origin, a: r.eu, b: { x: r.ev.x, y: r.ev.y } };
    const below = (cut - r.origin.z) / r.ev.z;
    const rect = [
      { x: -FAR, y: -FAR },
      { x: FAR, y: -FAR },
      { x: FAR, y: below },
      { x: -FAR, y: below },
    ];
    const region = clipRect([{ outer: r.region, holes: [] }], rect);
    return {
      face,
      polys: difference(
        region,
        holes.map((h) => h.map((q) => toFace(face, q))),
      ),
    };
  });
}

function roofPatterns(c: PlanContext, roof: Roof): Primitive[] {
  const { model, view } = c;
  const g = resolveGraphics(model.display, view, elementFacts(model, roof));
  if (!g.effect.visible) return [];
  return c.roofFaces(roof).flatMap(({ face, polys }) => {
    const pattern = surfacePatternOf(model, face.materialId, g.item('roof.surfacePattern'), view.scale);
    if (!pattern) return [];
    const segs = patternSegments(polys, pattern.hatch, { origin: { x: 0, y: 0 }, angle: pattern.angle });
    return lines(segs, (p) => toView(face, p), pattern.stroke, roof.id);
  });
}

/** Povrchové šrafy půdorysu (desky bez místnosti, střechy podlaží pohledu). */
export function drawPlanSurfacePatterns(model: Model, view: View, log?: SkipLog): Primitive[] {
  const main = <T extends { storeyId: Id; variant: { kind: string } }>(e: T) =>
    e.storeyId === view.storeyId && e.variant.kind === 'main';
  const slabs = categoryState(model.display, view, 'slab').visible ? allSlabs(model).filter(main) : [];
  const roofs = categoryState(model.display, view, 'roof').visible ? allRoofs(model).filter(main) : [];
  const faces = new Map<Id, RoofPlanFace[]>();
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
        roofFaces(r).flatMap(({ face, polys }) => polys.map((g) => g.outer.map((q) => toView(face, q)))),
      ),
    ]);
  const c: PlanContext = { model, view, covers, roofFaces };
  return [
    ...slabs.flatMap(each(log, 'slab', (s: Slab) => slabPatterns(c, s))),
    ...roofs.flatMap(each(log, 'roof', (r: Roof) => roofPatterns(c, r))),
  ];
}
