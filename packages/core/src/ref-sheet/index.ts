export * from './types.ts';
export { cleanSheet, colorLayer, REF_TOL } from './clean.ts';
export { itemBox as refItemBox } from './bbox.ts';
export {
  layerRole,
  layerInfo,
  colorInfo,
  REF_LAYER_ROLES,
  type RefLayerRole,
  type RefLayerInfo,
  type RefColorInfo,
} from './layers.ts';
export {
  findRegions,
  sheetLayout,
  inRegion,
  regionHas,
  REGION_GAP,
  type RefRegion,
  type RefLayout,
} from './regions.ts';
export { REF_REGION_WORDS, kindOfText, isMarkText, markCode, type RefRegionKind } from './region-words.ts';
export {
  queryItems,
  checkRect,
  filterItems,
  itemOut,
  RefQueryError,
  QUERY_LIMIT,
  QUERY_BUDGET,
  type RefQuery,
  type RefQueryResult,
} from './query.ts';
export { sheetSummary, sheetWarnings, kindCounts, WARN_NO_VECTORS, WARN_TEXT_AS_LINES } from './summary.ts';
export { parseDimNumber, type RefDimKind } from './dim-number.ts';
export { frameError, framePoint, framePaper, frameItem, type RefFrame } from './frame.ts';
export { findDims, type RefDimRaw, type RefDimFlag } from './dims.ts';
export {
  SCALE_SERIES,
  snapScale,
  dimCheck,
  scaleTexts,
  scaleCandidates,
  type RefScaleCandidate,
} from './scale.ts';
export { sheetDims, dimReport, type RefScaleReport, type RefDimOut } from './dim-report.ts';
export {
  findOutlines,
  outlineAt,
  outlineItems,
  insidePoly,
  OUTLINE_SKIP_ROLES,
  type RefOutline,
  type RefOutlineOptions,
  type RefRing,
} from './outlines.ts';
export { outlineLayers, type RefOutlineLayers } from './outline-layers.ts';
export { outlineOut, outlineContour, frameRing, type RefContour } from './outline-out.ts';
export {
  findParallels,
  findRows,
  FACTS_MAX_LINES,
  PARALLEL_MAX,
  type RefParallel,
  type RefRow,
} from './facts.ts';
export { findLineRows, LINE_ROW_MIN, type RefLineRow } from './facts-line-rows.ts';
export { legendRows, regionLinks, titleCode, type RefLink } from './facts-links.ts';
export {
  compareOutlines,
  type CmpModelPart,
  type CmpDrawingOutline,
  type CompareOptions,
} from './compare.ts';
export { cmpShape, type CmpShape, type CmpShapeIn } from './compare-shape.ts';
