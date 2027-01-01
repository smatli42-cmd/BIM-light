export * from './types.ts';
export * from './library.ts';
export * from './solve.ts';
export * from './zones.ts';
export * from './heights-text.ts';
export { topOver } from './above.ts';
export { heightRange } from './check-height.ts';
export * from './pick.ts';
export { drawCeilings } from './draw-view.ts';
export * from './check.ts';
export * from './summary.ts';
export * from './level-box.ts';
export { ceilingDesign, type DesignRow } from './describe.ts';
export { ceilingEdges, ceilingRuns, type CeilingEdge, type EdgeRun } from './edges.ts';
export { ceilingBoards, ceilingFaces, edgeLines, type CeilingFace } from './edge-bodies.ts';
export { edgeProfile, profileTemplate as edgeProfileTemplate, type EdgeProfile } from './edge-profile.ts';
export { isPair, upperKey } from './edge-use.ts';
export type { EdgeSummary, WallEdgeSummary } from './edge-rows.ts';
export { ringBox } from './edge-carry.ts';
export { wallSides, type CeilingWallSide } from './walls.ts';
export { hasArcs, maxRadius, ringPoints } from './ring.ts';
export * from './edge-types.ts';
export {
  dragLevelBox,
  LEVEL_SNAP,
  nearestTable,
  snapLevelBox,
  tablesIn,
  tablesUnder,
  type LevelSnap,
  type TableUnder,
} from './level-snap.ts';
export { levelDefaultHeight, LEVEL_KIND_NAMES } from './level-new.ts';
export { CEILING_SUBJECT, ceilingFacts } from './facts.ts';
export { shownCeilings, type ShownCeiling } from './shown.ts';
export { ownOutline } from './follow.ts';
export {
  CEILING_PRESET_KEYS,
  CEILING_PRESETS,
  presetOf,
  type CeilingPreset,
  type CeilingPresetKey,
} from './presets.ts';
export {
  presetBody,
  presetRows,
  projectPresets,
  type OwnCeilingPreset,
  type PresetRow,
} from './own-presets.ts';
export { isCeilingPreset } from './preset-schema.ts';
export { ceilingSectionBox, ceilingSectionLine, sectionThrough } from './section-line.ts';
export * from './island.ts';
export { islandHost, keptInside } from './island-place.ts';
export { insidePolys, toSegment } from './segments.ts';
export { profiledRuns, type ProfiledRun } from './edge-bodies.ts';
export type { EdgePart } from './edge-path.ts';
export { CEILING_OPENING_LIMIT, ceilingQuantities, levelAreas, type CeilingQuantity } from './quantities.ts';
export { atticBodies, kneeArea, type AtticBody } from './attic-bodies.ts';
export { atticGap, slopeArea } from './attic.ts';
export { atticFits } from './attic-fits.ts';
export { atticSizes, type AtticSizes } from './attic-sizes.ts';
export { atticShape } from './attic-parts.ts';
export { JOINT_NAMES } from './attic-quantities.ts';
export { ATTIC_DEFAULTS, ATTIC_PATHS, atticPath, type AtticPath } from '../commands/ceiling/attic.ts';
export { frontsDepth } from '../commands/ceiling/attic-fronts.ts';
export { chainLength } from './edge-chain.ts';
export { panelGrid, panelCounts, tileSpot, type PanelGrid, type TileCounts } from './panel-grid.ts';
