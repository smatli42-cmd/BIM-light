// Výběr 2D kresby: zásah čáry (vzdálenost k úsekům), zásah šrafy dovnitř (Archicad: klik do plochy šrafy),
// výběr rámečkem (zleva celé, zprava i protnuté) a úchyty vybrané položky.
import { liveDraft } from '../furniture/label.ts';
import { nearestOnPath, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { chainTouchesRect, polygonTouchesRect, type Rect } from '../selection/rect.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import type { GraphicView } from '../view/types.ts';
import { liveDimShape } from './dim2d-live.ts';
import { dimNumberBox } from './draw-dim.ts';
import { visibleDrafts } from './draw.ts';
import { sectionLabeling } from '../section/draw.ts';
import { pieceSeen } from '../section-label/section.ts';
import { keyholePolygon, segmentsPoints, shapeSegments } from './path.ts';
import { shapeVertices } from './transform.ts';
import { isTextShape, textBox, viewScale } from './text.ts';
import { furnitureTagLayout, isTagShape } from '../furniture/tag.ts';
import type { DraftItem, DraftOwner, DraftShape } from './types.ts';

/** Vzdálenost bodu k čarám položky (mm). */
export function draftDistance(d: DraftItem, p: Vec2): number {
  return Math.min(...shapeSegments(d.shape).map((s) => nearestOnPath(s, p).distance));
}

/** Leží bod uvnitř šrafy (mimo ostrůvky)? */
export function insideHatch(d: DraftItem, p: Vec2): boolean {
  const s = d.shape;
  return s.kind === 'hatch' && pointInPolygon(p, keyholePolygon(s.boundary, s.holes));
}

/** Čáry a plochy textu, popisky a kolečka popisky nábytku pro výběr (ostatní tvary jen čáry). */
function hitParts(s: DraftShape, scale: number): { lines: Path[]; areas: Vec2[][] } {
  if (isTagShape(s)) {
    const l = furnitureTagLayout(s, scale);
    const pts = l.leader?.points ?? [];
    const lines = pts.slice(1).map((end, i): Path => ({ kind: 'line', start: pts[i] as Vec2, end }));
    return { lines, areas: l.areas.map((a) => [...a]) };
  }
  return { lines: shapeSegments(s), areas: isTextShape(s) ? [textBox(s, scale)] : [] };
}

/** Vzdálenost ke kresbě; text a popiska se trefí do rámečku textu i kolem něj (STAV-interier 2, 3). */
function hitDistance(d: DraftItem, p: Vec2, scale: number, dimHeight: number): number {
  const { lines, areas: texts } = hitParts(d.shape, scale);
  // Číslo kóty 2D patří ke kótě jako u ostatních kót; okno výběru se dál řídí jen čarami.
  const number = d.shape.kind === 'dim' && dimHeight ? dimNumberBox(d.shape, dimHeight, scale) : null;
  const areas = number ? [...texts, number] : texts;
  // Text se trefí do rámečku i kolem něj v toleranci (malé písmo na celém listu má pár pixelů).
  if (areas.some((box) => pointInPolygon(p, box))) return 0;
  const edges = areas.flatMap((box) =>
    box.map((a, i): Path => ({ kind: 'line', start: a, end: box[(i + 1) % box.length] as Vec2 })),
  );
  return Math.min(...[...lines, ...edges].map((e) => nearestOnPath(e, p).distance));
}

/** Položky, které jde trefit: popiska nábytku v řezu jen u kusu, který je tam vidět (jinak se nekreslí). */
function pickable(m: Model, view: GraphicView, owner: DraftOwner): DraftItem[] {
  const all = visibleDrafts(m, view, owner);
  const s = owner.kind === 'section' ? m.sections[owner.sectionId] : undefined;
  if (!s || !all.some((d) => isTagShape(d.shape))) return all;
  const { sight } = sectionLabeling(m, s.id);
  return all.filter(
    ({ shape }) => !isTagShape(shape) || !shape.link || pieceSeen(m, s, shape.link.elementId, sight),
  );
}

/** Položka, jak se kreslí: popiska nábytku s živým textem (I1c), navázaná kóta 2D s živými body (ED4). */
export function drawnDraft(m: Model, d: DraftItem): DraftItem {
  const l = liveDraft(m, d);
  return l.shape.kind === 'dim' ? { ...l, shape: liveDimShape(m, l) } : l;
}

export interface DraftHit {
  readonly id: Id;
  readonly distance: number;
  /** Zásah dovnitř šrafy (ne do čáry). */
  readonly inside: boolean;
}

/** Položky pod kurzorem: nejdřív čáry do tolerance (nejbližší první), pak šrafy, do kterých bod padne. */
export function draftsAt(
  model: Model,
  view: GraphicView,
  owner: DraftOwner,
  p: Vec2,
  tol: number,
): DraftHit[] {
  const items = pickable(model, view, owner).map((d) => drawnDraft(model, d));
  return draftHits(items, p, tol, viewScale(view), dimHeightOf(model));
}

/** Výška čísla kóty 2D (mm na papíře), jak se kreslí. */
export const dimHeightOf = (m: Model): number => dimensionDefaults(m.display.paperSizes).textHeight;

/** Zásahy mezi položkami `items` (měřítko pro text a popisku; papír = 1; `dimHeight` = výška čísla kóty). */
export function draftHits(
  items: readonly DraftItem[],
  p: Vec2,
  tol: number,
  scale: number,
  dimHeight = 0,
): DraftHit[] {
  const lines = items
    .map((d) => ({ id: d.id, distance: hitDistance(d, p, scale, dimHeight), inside: false }))
    .filter((h) => h.distance <= tol)
    .sort((a, b) => a.distance - b.distance);
  const fills = items
    .filter((d) => !lines.some((h) => h.id === d.id) && insideHatch(d, p))
    .map((d) => ({ id: d.id, distance: tol, inside: true }));
  return [...lines, ...fills];
}

const inRect = (q: Vec2, r: Rect) => q.x >= r.x0 && q.x <= r.x1 && q.y >= r.y0 && q.y <= r.y1;

/** Výběr rámečkem: zleva doprava celé položky, zprava doleva (crossing) i protnuté. */
export function draftsInRect(
  model: Model,
  view: GraphicView,
  owner: DraftOwner,
  r: Rect,
  crossing: boolean,
): Id[] {
  const scale = viewScale(view);
  return pickable(model, view, owner)
    .map((d) => drawnDraft(model, d))
    .filter((d) => draftInRect(d, r, crossing, scale))
    .map((d) => d.id);
}

/** Vybere rámeček položku? Zleva doprava celou, zprava doleva (crossing) i protnutou; `scale` = měřítko textu. */
export function draftInRect(d: DraftItem, r: Rect, crossing: boolean, scale: number): boolean {
  const s = d.shape;
  const { lines, areas } = hitParts(s, scale);
  const line = segmentsPoints(lines);
  if (!crossing) return [...line, ...areas.flat()].every((q) => inRect(q, r));
  if (areas.length) return areas.some((a) => polygonTouchesRect(a, r)) || chainTouchesRect(line, r);
  // Čára jen ohraničuje: rámeček uvnitř uzavřené čáry se jí nedotkne; šrafa je plocha.
  if (s.kind === 'hatch') return polygonTouchesRect(line, r) || insideHatch(d, { x: r.x0, y: r.y0 });
  return chainTouchesRect(line, r);
}

/** Úchyty položky (konce, vrcholy, střed oblouku a kružnice). */
export const draftGrips = (d: DraftItem): Vec2[] => shapeVertices(d.shape);

/** Úsek 2D kresby nejblíž bodu (do tolerance) – Stěna z čáry (V) po něm vede novou stěnu (Revit Vybrat čáry). */
export function draftSegmentAt(
  model: Model,
  view: GraphicView,
  owner: DraftOwner,
  p: Vec2,
  tol: number,
): Path | null {
  let best: { seg: Path; d: number } | null = null;
  for (const d of visibleDrafts(model, view, owner))
    for (const seg of shapeSegments(d.shape)) {
      const dist = nearestOnPath(seg, p).distance;
      if (dist <= tol && (!best || dist < best.d)) best = { seg, d: dist };
    }
  return best?.seg ?? null;
}
