// Předměty – volný nábytek (docs/navrh-volny-nabytek.md, etapa P1).
export * from './types.ts';
export {
  TEMPLATES,
  templateOf,
  paramsProblem,
  fullParams,
  type ItemTemplate,
  type ParamSpec,
} from './templates/index.ts';
export { itemFrame, itemShape, itemOutline, itemToPlan, type ItemFrame } from './frame.ts';
export { itemFacts, drawItemPlan } from './draw-view.ts';
export { itemSolids, type ItemSolid } from './solids.ts';
export { itemsAt } from './pick.ts';
export { typeSymbol, flatten, symbolUnderlay, type FlatShape } from './symbol.ts';
export { symbolPath, symbolFromDraft, mirrorSymbolShape, symbolWithVertex } from './symbol-draft.ts';
export {
  SYMBOL_GRID,
  arcThrough as symbolArcThrough,
  finishDraft,
  pickSymbolShape,
  pointsNeeded,
  snapSymbolPoint,
  type SymbolTool,
} from './symbol-edit.ts';
