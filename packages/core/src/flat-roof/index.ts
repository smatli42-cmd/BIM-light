export * from './types.ts';
export {
  drainageMinThickness,
  layerBoundsAt,
  slabDrains,
  slabDrainSurface,
  slabLayerStack,
  slabTopAt,
} from './slab.ts';
export { drainageProblem, drainageReport } from './report.ts';
export { slopedSlabMeshes, type SlopedLayerMesh } from './solid.ts';
export { flatRoofType } from './recipe.ts';
export {
  checkDrainage,
  drainageRules,
  drainDiameter,
  drainLabel,
  slabDrainageIssues,
  slabScuppers,
  type DrainageCheckKind,
  type DrainageIssue,
} from './check.ts';
export { FLAT_ROOF_LIBRARY, FLAT_ROOF_LIBRARY_ID, type FlatRoofTemplate } from './library.ts';
export { slabCompositionText, slabLayerRanges, type LayerRange } from './layer-ranges.ts';
export { edgeStripAreas } from './edge-strip.ts';
export { drainOutline, drainsAt } from './pick.ts';
