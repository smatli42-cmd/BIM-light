// Výšková kóta v půdorysu (české zvyklosti, vzor Arditu): značka **rámeček** = výška horního líce podlahy /
// desky v bodě (relativně k ±0,000) v obdélníku tenkou čarou, bez praporku – asociativní k desce (jinak
// k úrovni podlaží). Značka **kroužek** = kóta terénu u nároží (RT / UT, terrain.ts) navázaná na roh stěny.
// Anotace podlaží se skupinou anotací a zámkem (základ 28); vzhled z položek `levelDim.*`.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { pointInSlab } from '../slab/pick.ts';
import { allSlabs } from '../slab/queries.ts';
import type { GraphicView, View } from '../view/types.ts';
import { LEVEL_FORMAT } from './format.ts';
import { levelLookIn, levelLookShown, type LevelLook } from './look.ts';
import { annotationFacts } from '../section/facts.ts';
import { annotationState } from '../view/effective.ts';
import type { ViewVisibility } from '../view/hidden.ts';
import { refShown, sectionRefShown } from '../view/ref-shown.ts';
import { markZ, rtSourceOf } from './rt-source.ts';
import type { LevelRef } from './types.ts';
import { absoluteText, elevationText, levelZ } from './value.ts';
import {
  cornerPoint,
  drawTerrainMark,
  painter,
  terrainLines,
  textWidth,
  type CornerAnchor,
  type Painter,
} from './terrain.ts';
import { DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/** Značka v půdorysu: rámeček (výška podlahy), nebo kroužek (kóta terénu RT / UT u nároží). */
export type PlanLevelMarker = 'box' | 'circle';
export const PLAN_LEVEL_MARKERS: readonly PlanLevelMarker[] = ['box', 'circle'];

export interface PlanLevelDimension {
  readonly id: Id;
  readonly storeyId: Id;
  readonly ref: LevelRef;
  /** Kótovaný bod v půdorysu (mm). */
  readonly point: Vec2;
  /** Střed textu (rámeček), u kroužku začátek poličky. */
  readonly textAt: Vec2;
  readonly marker: PlanLevelMarker;
  readonly absolute: boolean;
  /** Kóta terénu: rostlý a upravený terén zadaný ručně (mm k ±0,000); RT chybí = z terénu (rt-source.ts). */
  readonly rt?: number | null;
  readonly ut?: number | null;
  /** Kóta terénu navázaná na roh stěny (posune se s ním); chybí = pevný bod. */
  readonly anchor?: CornerAnchor | null;
  readonly annotationLayerId: Id;
  readonly locked: boolean;
  /** Generátor (K5): schodiště, jehož stair.dimension kótu vytvořil; chybí = ruční kóta. */
  readonly generatorId?: Id;
}

/**
 * Na co kóta v bodě ukazuje: horní líc nejvyšší desky podlaží pod bodem, jinak úroveň podlaží. Deska nad
 * rovinou řezu půdorysu `cutPlane` (podhled, horní strop) v půdorysu vidět není, kóta ji nebere (fronta-nalezu-2 DP-13).
 * `view` = pohled, ve kterém kóta vzniká: desku v něm skrytou také nebere.
 */
export function planLevelRef(model: Model, storeyId: Id, p: Vec2, view?: View): LevelRef {
  const cut = (model.storeys[storeyId]?.elevation ?? 0) + (view?.cutPlane ?? DEFAULT_CUT_HEIGHT);
  const top = allSlabs(model)
    .filter((s) => s.storeyId === storeyId && s.variant.kind === 'main' && pointInSlab(s, p))
    .filter((s) => slabLevels(model, s).top <= cut && (!view || refShown(model, view, s.id)))
    .sort((a, b) => slabLevels(model, b).top - slabLevels(model, a).top)[0];
  return top ? { kind: 'edge', elementId: top.id, edge: 'top' } : { kind: 'storey', storeyId };
}

/** Odkaz kopie kóty: prvek kopírovaný zároveň (podesta, deska) = jeho kopie, jinak úroveň pod bodem. */
export function copiedLevelRef(
  model: Model,
  d: PlanLevelDimension,
  storeyId: Id,
  map: ReadonlyMap<Id, Id> | undefined,
): LevelRef {
  const own = Object.entries(d.ref).find(([, v]) => typeof v === 'string' && map?.has(v));
  return own
    ? ({ ...d.ref, [own[0]]: map?.get(own[1] as Id) } as LevelRef)
    : planLevelRef(model, storeyId, d.point);
}

/** Kótovaný bod: roh stěny, na který je kóta navázaná, jinak uložený bod. */
export const planLevelPoint = (model: Model, d: PlanLevelDimension): Vec2 =>
  (d.anchor && cornerPoint(model, d.anchor)) || d.point;

/** Řádky textu kóty (rámeček: jedna hodnota; kroužek: RT / UT podle stylu); null = odkaz neplatí. */
export function planLevelTexts(
  model: Model,
  d: PlanLevelDimension,
  look: Pick<LevelLook, 'terrain' | 'format'> = { terrain: null, format: LEVEL_FORMAT },
): string[] | null {
  if (d.marker === 'circle') {
    const [rt, ut] = [markZ(model, d, 'rt'), markZ(model, d, 'ut')];
    const lines = terrainLines(model, look, { rt, ut, absolute: d.absolute });
    // RT z terénu a upravený terén nezadaný: řádek „UT=?“ se nekreslí.
    return rtSourceOf(d) === 'terrain' && rt !== null && ut === null ? lines.slice(0, 1) : lines;
  }
  const z = levelZ(model, d.ref, { point: planLevelPoint(model, d) });
  if (z === null) return null;
  return [d.absolute ? absoluteText(model, z, look.format) : elevationText(z, look.format)];
}

/** Rámeček kolem hodnoty (tenká čára). */
function boxMark(at: Vec2, point: Vec2, text: string, th: number, p: Painter): Primitive[] {
  const w = textWidth(text, th) / 2 + th * 0.4;
  const h = th * 0.9;
  const box = [
    { x: at.x - w, y: at.y - h },
    { x: at.x + w, y: at.y - h },
    { x: at.x + w, y: at.y + h },
    { x: at.x - w, y: at.y + h },
  ];
  const out = [...p.line(box, true), ...p.text(at, text)];
  // Odkazová čára (Revit „Leader“): hodnota je mimo kótovaný bod → čára od bodu k bližší straně rámečku.
  const dx = point.x - at.x;
  const dy = point.y - at.y;
  if (Math.abs(dx) > w || Math.abs(dy) > h) {
    const k = Math.min(w / Math.abs(dx || 1e-9), h / Math.abs(dy || 1e-9));
    out.push(...p.line([point, { x: at.x + dx * k, y: at.y + dy * k }]));
  }
  return out;
}

/** Kresba kóty; `point` = kótovaný bod z modelu (u rohu stěny se s ním posune i hodnota). */
export function drawPlanLevel(
  d: PlanLevelDimension,
  lines: readonly string[],
  point: Vec2,
  look: LevelLook,
  scale: number,
): Primitive[] {
  const th = look.textSize * scale;
  const p = painter(d.id, look);
  const shift = { x: point.x - d.point.x, y: point.y - d.point.y };
  const textAt = { x: d.textAt.x + shift.x, y: d.textAt.y + shift.y };
  if (d.marker === 'box') return boxMark(textAt, point, lines[0] ?? '', th, p);
  const r = (look.markSize / 2) * scale;
  return drawTerrainMark({ point, textAt, lines }, r, th, p);
}

/** Vzhled kóty z položek kresby v půdorysu. */
export const planLevelLook = (model: Model, view: GraphicView, d: PlanLevelDimension): LevelLook =>
  levelLookIn(
    model.display,
    view,
    annotationFacts(d.id, 'dimension', { kind: 'planLevelDim' }, d.annotationLayerId),
  );

/** Vzhled kóty, která je v půdorysu vidět; null = nekreslí se. Jedna odpověď pro kresbu i zásah myší. */
export function shownPlanLevelLook(
  model: Model,
  view: { storeyId: Id } & GraphicView & ViewVisibility,
  d: PlanLevelDimension,
): LevelLook | null {
  if (d.storeyId !== view.storeyId) return null;
  // Kroužek RT / UT je kóta terénu, na prvku nezávisí.
  if (d.marker === 'box' && !sectionRefShown(model, view, d.ref)) return null;
  if (!annotationState(model.display, view, { kind: 'planLevelDim' }, d.annotationLayerId).visible)
    return null;
  const look = planLevelLook(model, view, d);
  return levelLookShown(look, d.marker === 'circle') ? look : null;
}

/** Výškové kóty podlaží pohledu (půdorys): skupina anotací, funkce grafiky (kategorie kót). */
export function drawPlanLevels(
  model: Model,
  view: { storeyId: Id; scale: number } & GraphicView & ViewVisibility,
  log?: SkipLog,
): Primitive[] {
  return Object.values(model.planLevelDims ?? {}).flatMap(
    each(log, 'planLevelDim', (d) => {
      const look = shownPlanLevelLook(model, view, d);
      const lines = look && planLevelTexts(model, d, look);
      return lines ? drawPlanLevel(d, lines, planLevelPoint(model, d), look, view.scale) : [];
    }),
  );
}
