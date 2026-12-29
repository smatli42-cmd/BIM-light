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
export { snapItemMove, snapItemPlace } from './snap.ts';
export * from './template-for.ts';
export { itemFacts, drawItemPlan } from './draw-view.ts';
export { hasDryerOnTop } from './stacked.ts';
export { itemSolids, type ItemSolid } from './solids.ts';
export { itemsAt } from './pick.ts';
export { typeSymbol, flatten, symbolUnderlay, type FlatShape } from './symbol.ts';
export { symbolBlockOf, symbolBlockOwner } from './symbol-block.ts';
export {
  SYMBOL_GRID,
  arcThrough as symbolArcThrough,
  finishDraft,
  pickSymbolShape,
  pointsNeeded,
  snapSymbolPoint,
  type SymbolTool,
} from './symbol-edit.ts';
export * from './mount-types.ts';
export * from './seating/index.ts';
export { faceFrame, faceMountAt, faceUnder, turnUnder, type FaceFrame } from './face-frame.ts';
export { hostName as mountHostName } from './mount-follow.ts';
export { betweenState, type BetweenState } from './between.ts';
export { panelClashes, clashesOfPanel, type PanelClash } from './panel-clash.ts';
export { faceEdges } from './face-edges.ts';
export { fieldsThatFit } from './face-fields.ts';
export { centreFromEdges, faceExtent, faceRange, type FaceRange } from './face-edges.ts';
export * from './face-spot.ts';
export * from './furniture-part.ts';
export * from './face-snap.ts';
export * from './draft.ts';
export * from './gap-spot.ts';
export * from './editor-items.ts';
export { editorGraphicAt, graphicViewRing, viewGraphicLines } from './editor-graphics.ts';
export { facePose } from './face-frame.ts';
export { ghostBox, type GhostBox } from './ghost-box.ts';
export { wallUnder, nearFace } from './wall-face.ts';
export { mirroredU, outerSide, sideFrame, uprightSides } from './side-face.ts';
export { sameSource, twinItem } from './face-twin.ts';
export { backMounted } from './pose.ts';
export {
  FUNCTION_RULES,
  ITEM_FUNCTIONS,
  typeFunction,
  typeIfcClass,
  type ItemFunction,
} from './functions.ts';
export * from './role-color.ts';
export { productOf, type ProductText } from './product.ts';
