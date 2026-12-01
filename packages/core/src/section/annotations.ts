// Anotace řezu v jeho kresbě (vyčleněno ze section/draw.ts): výškové kóty, délkové kóty, 2D kresba řezu
// (základ 22, patří jen řezu) a popisy skladby. Viditelnost podle skupin anotací, grafika přes funkci grafiky.
import type { Primitive } from '../drawing/primitives.ts';
import { drawCompositionTags } from '../composition-tag/draw.ts';
import { drawDrafts } from '../drafting/draw.ts';
import { drawLevelDims } from '../level-dim/draw.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDims } from '../section-dim/draw.ts';
import type { Section } from './types.ts';

export const drawSectionAnnotations = (model: Model, s: Section): Primitive[] => [
  ...drawLevelDims(model, s),
  ...drawSectionDims(model, s),
  ...drawDrafts(model, s, { kind: 'section', sectionId: s.id }),
  ...drawCompositionTags(model, s),
];
