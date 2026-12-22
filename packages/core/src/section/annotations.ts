// Anotace řezu v jeho kresbě (vyčleněno ze section/draw.ts): výškové kóty, délkové kóty, 2D kresba řezu
// (základ 22, patří jen řezu) a popisy skladby. Viditelnost podle skupin anotací, grafika přes funkci grafiky.
import { group, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawCompositionTags } from '../composition-tag/draw.ts';
import { drawDrafts } from '../drafting/draw.ts';
import { isTagShape } from '../furniture/tag.ts';
import { drawSymbols } from '../symbol/draw.ts';
import { drawLevelDims } from '../level-dim/draw.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDims } from '../section-dim/draw.ts';
import type { Section } from './types.ts';

export const drawSectionAnnotations = (model: Model, s: Section, log?: SkipLog): Primitive[] => [
  ...group(log, 'symbol', () => drawSymbols(model, s, { kind: 'section', sectionId: s.id }, log)),
  ...group(log, 'levelDim', () => drawLevelDims(model, s, log)),
  ...group(log, 'sectionDim', () => drawSectionDims(model, s, log)),
  ...group(log, 'draft', () => drawDrafts(model, s, { kind: 'section', sectionId: s.id }, log)),
  ...group(log, 'compositionTag', () => drawCompositionTags(model, s, log)),
];

/** Kolečka popisek nábytku až nakonec: jejich maska má zakrýt i značky prvků (úhlopříčky otevírání dvířek). */
export function furnitureTagsLast(model: Model, prims: Primitive[]): Primitive[] {
  const tag = (p: Primitive) => {
    const d = p.source.elementId ? model.drafts[p.source.elementId] : undefined;
    return !!d && isTagShape(d.shape);
  };
  return prims.some(tag) ? [...prims.filter((p) => !tag(p)), ...prims.filter(tag)] : prims;
}
