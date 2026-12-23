// Editor šablon (PS6): jemné úpravy definice – cesty ke vzorcům, umístění dílů, druhy dílů, zkouška rozsahů.
export * from './paths.ts';
export { CUSHION_FIELDS, type CushionField } from './cushion-paths.ts';
export { formulaNames, usesOfKey, useText } from './map-formulas.ts';
export * from './formula-problem.ts';
export { sameFormula } from './expr.ts';
export { evaluateDraft, hasBody } from './draft-eval.ts';
export { SIZE_OF, sizeExpr, sizeMeasure, type Axis as TemplateAxis } from './size-expr.ts';
export * from './place.ts';
export { PART_KINDS, partKindOf, type PartKind } from './part-kinds.ts';
export * from './check-gap.ts';
export * from './flex-matrix.ts';
export {
  partFaces,
  TEMPLATE_VIEWS,
  templateShapes,
  type TemplateShape as TemplateViewShape,
  type TemplateView,
} from './view-shapes.ts';
export { templateDims, type DimKind, type TemplateDim } from './view-dims.ts';
export * from './outline.ts';
export { draftErrors, pathProblem } from './draft-check.ts';
