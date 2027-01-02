// Kresba 2D kresby jako primitiva s číslem pera (základy 11, 22, 32). Pero, typ čáry a barva položky jsou
// její vlastní výchozí grafika (patro 1 nad kategorií „Kresba 2D“) – styl, pravidla a přepisy pohledu je
// mohou změnit (Rozhodl Code 4). Viditelnost podle skupiny anotací (základ 28).
import { liveDraftShape } from '../furniture/label.ts';
import { isTagShape } from '../furniture/tag.ts';
import { labelTypeFor } from '../label/registry.ts';
import { isFootingLabel } from '../footing/label-place.ts';
import { viewTextSettings, TEXT_DEFAULTS, type TextSettings } from '../style/text-settings.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { libraryHatch, NO_HATCH } from '../hatch/registry.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { annotationState } from '../view/effective.ts';
import { draftSubject } from '../view/item-layer.ts';
import { viewShows } from '../view/hidden.ts';
import { labelShown } from '../view/label-shown.ts';
import type { GraphicView } from '../view/types.ts';
import { HATCH_ORIGIN } from '../wall/draw-hatch.ts';
import { keyholePolygon, pathPoints, segmentsPoints, shapeSegments } from './path.ts';
import { draftOwnerId, type DraftItem, type DraftOwner } from './types.ts';
import { draftLayerOf, draftOwnEffect, layerLineEffect } from './layer-line.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { drawDraftDim } from './draw-dim.ts';
import { drawDraftText } from './draw-text.ts';
import { viewScale } from './text.ts';

export const DRAFT_CATEGORY = 'drawing-2d' as const;

/** Patří položka tomuto vlastníkovi (podlaží půdorysu / řez)? */
export const ownedBy = (d: DraftItem, owner: DraftOwner): boolean =>
  d.owner.kind === owner.kind && draftOwnerId(d.owner) === draftOwnerId(owner);

/** Položky vlastníka viditelné v pohledu (skupina anotací zapnutá, položka ani její prvek v pohledu neskrytý – revize 34-2). */
export function visibleDrafts(model: Model, view: GraphicView, owner: DraftOwner): DraftItem[] {
  const inFoundation = (view as { readonly kind?: string }).kind === 'foundation';
  return Object.values(model.drafts ?? {}).filter(
    (d) =>
      ownedBy(d, owner) &&
      isFootingLabel(d) === inFoundation &&
      annotationState(model.display, view, draftSubject(d), d.annotationLayerId).visible &&
      viewShows(model, view, d.id) &&
      labelShown(model, view, d),
  );
}

/** Vlastní čára položky; popiska prvku ji nemá, pero jí dá její typ (navrh-editor-popisek 3.5). */
function ownLine(model: Model, d: DraftItem): Pick<ElementFacts, 'ownDefault' | 'ownDefaultSource'> {
  if (!isTagShape(d.shape)) return { ownDefault: draftOwnEffect(d), ownDefaultSource: 'vlastnost čáry' };
  const { type } = labelTypeFor(model.display, d.shape.link?.spot ?? 'furniture', d.shape.link?.typeId);
  return {
    ownDefault: type.pen === null ? {} : { projectionPen: type.pen },
    ownDefaultSource: `typ popisky ${type.name}`,
  };
}

/**
 * Fakta o položce pro funkci grafiky: kategorie Kresba 2D, nad ní vlastnosti čáry hladiny (ED2b, „Dle hladiny“)
 * a nad nimi vlastní tloušťka (pero) / typ / barva položky (patro „vlastní grafika prvku“, návrh Editor 2D -2,
 * 4.5); null = Dle hladiny, co hladina nemá, dá styl (kategorie Kresba 2D).
 */
export function draftFacts(model: Model, d: DraftItem): ElementFacts {
  const layer = draftLayerOf(model, d.annotationLayerId);
  return {
    ...annotationFacts(d.id, DRAFT_CATEGORY, draftSubject(d), d.annotationLayerId),
    ...(layer?.line && {
      layerDefault: layerLineEffect(layer.line),
      layerDefaultSource: `hladina ${layer.name}`,
    }),
    ...ownLine(model, d),
  };
}

/** Grafika položky: kategorie Kresba 2D, nad ní vlastní pero / typ / barva položky. */
export const draftGraphics = (model: Model, view: GraphicView, d: DraftItem): ResolvedEffect =>
  resolveGraphics(model.display, view, draftFacts(model, d)).effect;

const strokeOf = (g: ResolvedEffect): Stroke => ({
  pen: g.projectionPen,
  color: g.lineColor,
  lineType: g.lineType,
});

/** Primitiva jedné položky. */
export function drawDraft(
  model: Model,
  d: DraftItem,
  g: ResolvedEffect,
  scale = 1,
  ts: TextSettings = TEXT_DEFAULTS,
): Primitive[] {
  const source = { elementId: d.id, role: 'kresba 2D' };
  // Navázaná popiska nábytku (I1c) bere text živě z kusu.
  const s = liveDraftShape(model, d.shape, d.owner);
  if (s.kind === 'text' || s.kind === 'label') return drawDraftText(d, s, g, scale, ts);
  if (s.kind === 'dim') return drawDraftDim(model, d, s, g, scale);
  if (s.kind !== 'hatch') {
    const closed = s.kind === 'circle' || (s.kind === 'polyline' && s.path.closed);
    const pts = segmentsPoints(shapeSegments(s));
    if (closed && pts.length > 2) pts.pop();
    return [{ kind: 'line', points: pts, closed, stroke: strokeOf(g), source }];
  }
  const out: Primitive[] = [];
  const hatch =
    model.display.hatches[s.hatchId ?? NO_HATCH] ??
    libraryHatch(s.hatchId ?? NO_HATCH) ??
    libraryHatch(NO_HATCH);
  if (hatch)
    out.push({
      kind: 'hatch',
      polygon: keyholePolygon(s.boundary, s.holes),
      hatch,
      pen: s.hatchPen,
      lineColor: d.color ?? g.lineColor,
      fillColor: s.fillColor,
      origin: HATCH_ORIGIN,
      source: { ...source, role: 'šrafa' },
    });
  if (s.outline)
    for (const p of [s.boundary, ...s.holes])
      out.push({ kind: 'line', points: pathPoints(p), closed: true, stroke: strokeOf(g), source });
  return out;
}

/** Kresba 2D vlastníka v pohledu; šrafy pod čarami (Archicad: pořadí zobrazení šrafy pod čarami). */
export function drawDrafts(model: Model, view: GraphicView, owner: DraftOwner, log?: SkipLog): Primitive[] {
  const items = visibleDrafts(model, view, owner);
  const ts = viewTextSettings(model.display, view);
  const order = (d: DraftItem) => (d.shape.kind === 'hatch' ? 0 : 1);
  return [...items]
    .sort((a, b) => order(a) - order(b))
    .flatMap(
      each(log, 'draft', (d) => {
        const g = draftGraphics(model, view, d);
        return g.visible ? drawDraft(model, d, g, viewScale(view), ts) : [];
      }),
    );
}
