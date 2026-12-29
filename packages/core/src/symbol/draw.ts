// Kresba značek 2D (návrh Značky 2D kap. 10–11, Z1): kreslí je jen kreslič jejich vlastníka (půdorys podlaží,
// řez / pohled, list) – jinde, ani ve 3D, se nečtou. Čáry mají pero, typ a barvu, jak byly v bloku nakresleny
// (patro „vlastní grafika prvku“), nad tím kategorie Značky a styl (základy 11, 30). Volitelná maska
// (výplň barvou papíru pod obálkou čar i textů) zakryje model pod značkou; anotace se kreslí až po značkách.
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { draftOwnEffect, draftLayerOf, layerLineEffect } from '../drafting/layer-line.ts';
import { drawDraft } from '../drafting/draw.ts';
import { segmentsPoints, shapeSegments } from '../drafting/path.ts';
import { textBox, viewScale } from '../drafting/text.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { viewTextSettings, TEXT_DEFAULTS } from '../style/text-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { annotationState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { boundsOf, symbolFactor, symbolMirrored, symbolPointMap, symbolShape } from './geometry.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE, type SymbolInstance, type SymbolOwner } from './types.ts';

export const SYMBOL_CATEGORY = 'symbol' as const;
export const SYMBOL_SUBJECT = { kind: 'symbol', category: SYMBOL_CATEGORY } as const;

/** Role výplně masky: plátno ji kreslí až po všem, co je v kresbě před ní (i po čarách). */
export { MASK_COLOR, SYMBOL_MASK_ROLE };

const sameOwner = (a: SymbolOwner, b: SymbolOwner): boolean =>
  a.kind === b.kind && JSON.stringify(a) === JSON.stringify(b);

/** Značky vlastníka (bez ohledu na viditelnost). */
export const symbolsOf = (m: Model, owner: SymbolOwner): SymbolInstance[] =>
  Object.values(m.symbols ?? {}).filter((s) => sameOwner(s.owner, owner));

/** Značky vlastníka viditelné v pohledu (skupina anotací zapnutá, kus v pohledu neskrytý). */
export function visibleSymbols(m: Model, view: GraphicView, owner: SymbolOwner): SymbolInstance[] {
  return symbolsOf(m, owner).filter(
    (s) =>
      annotationState(m.display, view, SYMBOL_SUBJECT, s.annotationLayerId).visible &&
      viewShows(m, view, s.id),
  );
}

/** Fakta čáry značky pro funkci grafiky: kategorie Značky, nad ní hladina a vlastní grafika čáry bloku. */
export function symbolFacts(m: Model, s: SymbolInstance, d: DraftItem): ElementFacts {
  const layer = draftLayerOf(m, d.annotationLayerId);
  return {
    ...annotationFacts(s.id, SYMBOL_CATEGORY, SYMBOL_SUBJECT, s.annotationLayerId),
    ...(layer?.line && {
      layerDefault: layerLineEffect(layer.line),
      layerDefaultSource: `hladina ${layer.name}`,
    }),
    ownDefault: draftOwnEffect(d),
    ownDefaultSource: 'čára značky',
  };
}

/** Kresba bloku kusu v souřadnicích vlastníka (šrafy pod čarami). */
export function symbolDrafts(m: Model, s: SymbolInstance, scale: number): DraftItem[] {
  const b = m.blocks?.[s.blockId];
  if (!b) return [];
  const k = symbolFactor(b, s, scale);
  const f = symbolPointMap(b, s, k);
  return paperDrafts(m, 'block', b.id).map((d) => ({
    ...d,
    shape: symbolShape(d.shape, f, k, symbolMirrored(s)),
  }));
}

type Box = { min: Vec2; max: Vec2 };
/** Mezipaměť obálek: model je neměnný, obálka platí pro tentýž kus, kresby, bloky a měřítko (výběr při pohybu myši). */
const BOXES = new WeakMap<
  SymbolInstance,
  { drafts: unknown; blocks: unknown; scale: number; box: Box | null }
>();

function boxOf(ds: readonly DraftItem[], s: SymbolInstance): Box | null {
  const pts = ds.flatMap((d) =>
    d.shape.kind === 'text'
      ? [d.shape.at]
      : d.shape.kind === 'label'
        ? [d.shape.tip]
        : segmentsPoints(shapeSegments(d.shape)),
  );
  return boundsOf(pts.length ? pts : [s.at]);
}

/** Obálka i s plochou textů a popisek (bod vložení textu na výběr značky nestačí). */
function boxWithTexts(ds: readonly DraftItem[], s: SymbolInstance, scale: number): Box | null {
  const texts = ds.flatMap((d) =>
    d.shape.kind === 'text' || d.shape.kind === 'label' ? textBox(d.shape, scale) : [],
  );
  const box = boxOf(ds, s);
  return texts.length && box ? boundsOf([box.min, box.max, ...texts]) : box;
}

/** Obálka kusu v souřadnicích vlastníka (výběr, dotaz symbol.list). */
export function symbolBounds(m: Model, s: SymbolInstance, scale: number): Box | null {
  const hit = BOXES.get(s);
  if (hit && hit.drafts === m.drafts && hit.blocks === m.blocks && hit.scale === scale) return hit.box;
  const box = boxWithTexts(symbolDrafts(m, s, scale), s, scale);
  BOXES.set(s, { drafts: m.drafts, blocks: m.blocks, scale, box });
  return box;
}

/** Primitiva jednoho kusu s danou grafikou čar (pohled i list). */
export function drawSymbol(
  m: Model,
  s: SymbolInstance,
  scale: number,
  effect: (d: DraftItem) => ResolvedEffect,
  textScale: number,
  ts = TEXT_DEFAULTS,
): Primitive[] {
  const ds = symbolDrafts(m, s, scale);
  const out: Primitive[] = [];
  const shown = ds.map((d) => ({ d, g: effect(d) })).filter((x) => x.g.visible);
  // Značka, ze které grafika nenechá nic vidět, nemá co maskovat (prázdný blok masku má, kreslí se jeho místo).
  const box = s.mask && (shown.length || !ds.length) ? boxWithTexts(ds, s, textScale) : null;
  if (box)
    out.push({
      kind: 'fill',
      polygon: [box.min, { x: box.max.x, y: box.min.y }, box.max, { x: box.min.x, y: box.max.y }],
      color: MASK_COLOR,
      transparency: 0,
      source: { elementId: s.id, role: SYMBOL_MASK_ROLE },
    });
  for (const { d, g } of shown) out.push(...drawDraft(m, { ...d, id: s.id }, g, textScale, ts));
  return out.map((p) => ({ ...p, source: { ...p.source, elementId: s.id } }));
}

/** Značky vlastníka v pohledu (půdorys, řez). */
export function drawSymbols(
  m: Model,
  view: GraphicView,
  owner: SymbolOwner,
  log?: SkipLog,
  which: (s: SymbolInstance) => boolean = () => true,
): Primitive[] {
  const scale = viewScale(view);
  const ts = viewTextSettings(m.display, view);
  return visibleSymbols(m, view, owner)
    .filter(which)
    .flatMap(
      each(log, 'symbol', (s) =>
        drawSymbol(
          m,
          s,
          scale,
          (d) => resolveGraphics(m.display, view, symbolFacts(m, s, d)).effect,
          scale,
          ts,
        ),
      ),
    );
}

/** Značky listu (mm papíru, 1 : 1); grafika jako 2D kresba listu – papír styl nemá. */
export function drawSheetSymbols(
  m: Model,
  sheetId: string,
  effect: (d: DraftItem) => ResolvedEffect,
): Primitive[] {
  return symbolsOf(m, { kind: 'sheet', sheetId }).flatMap((s) => drawSymbol(m, s, 1, effect, 1));
}
