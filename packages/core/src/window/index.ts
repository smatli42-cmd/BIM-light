export * from './types.ts';
export * from './hardware.ts';
export * from './migrate-v52.ts';
export * from './library.ts';
export * from './shape.ts';
export * from './place.ts';
export * from './outline.ts';
export * from './cut.ts';
export * from './cut-3d.ts';
export * from './describe.ts';
export * from './migrate-v51.ts';
export * from './solids.ts';
export * from './plan-draw.ts';
export * from './templates.ts';
export * from './elevation.ts';
export * from './preview.ts';
export * from './section-proj.ts';
export * from './hardware-solids.ts';
export type { HandlePanel } from './handle-spot.ts';
export { SILL_SHAPES, sillShapeOf, sillSideOf, type SillShape, type SillSide } from './sill.ts';
export * from './tags.ts';
export { openingLabel, tagSpot, type LabelTrial, type OpeningLabel } from './opening-label.ts';
export { openingLabelPrims } from './plan-tags.ts';
export * from './label-sample.ts';
export { DEFAULT_LINTEL, lintelOf, lintelBlocks, lintelMaterial, type LintelBlock } from './lintel.ts';
export { fillSectionCut, crossesWall, type FillSectionCut, type FillSlice } from './section-cut.ts';
export { REVEAL_DEFAULTS, revealPatched } from './reveal.ts';
export {
  SHADING_CONTROLS,
  SHADING_DEFAULTS,
  SHADING_MOUNTS,
  SHADING_RAILS,
  type ShadingKind,
  type ShadingMount,
  type ShadingOptions,
  type WindowShading,
} from './shading/types.ts';
export type { ShadingBox } from './shading/box.ts';
export { depthOffer, keptDepth, offerText, type DepthOffer } from './shading/depth.ts';
export { shadingBar, shadingSetting, shadingValues } from './shading/setting.ts';
export {
  SHADING_CONTROL_NAMES,
  SHADING_KIND_NAMES,
  SHADING_RAIL_NAMES,
  shadingWarnings,
  SHADING_MOUNT_NAMES,
  shadingOf,
  shadingProblemTexts,
} from './shading/describe.ts';
export { facadeWindows } from './shading/facade.ts';
export { shadingSolids, shadingVoid } from './shading/solids.ts';
export { shadingDetail, type ShadingDetail } from './shading/detail.ts';
