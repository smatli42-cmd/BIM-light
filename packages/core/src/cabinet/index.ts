// Skříně na míru (docs/navrh-nabytek-na-miru.md, etapa N1).
export * from './types.ts';
export * from './double.ts';
export * from './editor-auto-dims.ts';
export * from './roles.ts';
export * from './frame.ts';
export * from './corpus.ts';
export * from './materials.ts';
export * from './place.ts';
export * from './draw.ts';
export * from './draw-view.ts';
export * from './solids.ts';
export * from './pick.ts';
export * from './project.ts';
export * from './clip.ts';
export * from './board-edit.ts';
export * from './parts.ts';
export * from './slope.ts';
export * from './cover.ts';
export * from './snap.ts';
export * from './section.ts';
export * from './section-marks.ts';
export * from './section-place.ts';
export * from './editor-view.ts';
export * from './editor-spaces.ts';
export * from './editor-appliances.ts';
export * from './spaces.ts';
export { hasPlacedShelves } from './inside-shelves.ts';
export { planInside, planJoin } from './inside-plan.ts';
export { equalRoot } from './inside-equal.ts';
export * from './inside-types.ts';
export { placeOfPick, STEP_KINDS, STEP_NAMES, stepCount, stepPlaces, type StepKind } from './inside-step.ts';
export * from './drawers.ts';
export { frontSpacePath, overlayOf } from './fronts.ts';
export * from './editor-pick.ts';
export * from './editor-cut.ts';
export * from './editor-cut-mark.ts';
export * from './user-dims.ts';
export * from './dim-anchors.ts';
export * from './dim-cutouts.ts';
export * from './editor-snap.ts';
export * from './face-tool.ts';
export * from './face-tool-view.ts';
export * from './edge-drag.ts';
export * from './handles.ts';
export * from './handle-type.ts';
export * from './handle-custom-list.ts';
export { customHandleOutlines } from './handle-custom.ts';
export {
  fittedPart,
  libraryInProject,
  libraryParts,
  partTemplateId,
  partTemplates,
  type PlacedPart,
} from './custom-part.ts';
export { cabinetCustomParts, fittingItemBoxes, pickedFittingBox } from './custom-parts.ts';
export * from './upholstery-types.ts';
export { cushionsOf } from './upholstery-rows.ts';
export { upholsteryGrid, upholsteryShape } from './upholstery.ts';
export { sidesOf, upholsterySide } from './upholstery-side.ts';
export { flapOf } from './door-types.ts';
export { doorHingeCount } from './front-hardware.ts';
export { legShapeOf, MAX_TILT, type LegShape } from './table-leg-shape.ts';
export {
  bayAxes,
  bayIndex,
  bayMiddle,
  bayPoint,
  boardAbove,
  boardBays,
  hasLed,
  ledInSpace,
  type Bay,
  type BayAxis,
} from './led-bay.ts';
export { LED, ledBox, ledEdge, ledEdges } from './led.ts';
export { isBaseId } from './custom-base.ts';
export { partUses, usesText } from './part-uses.ts';
export * from './rails.ts';
export { railPieceBox, railPieces } from './rail-shape.ts';
export * from './rail-drag.ts';
export { faceEdgeTree, isFaceBoard } from './front-edge.ts';
export * from './front-grid.ts';
export * from './front-checks.ts';
export { facesFromSpaces } from './front-copy.ts';
export * from './front-fields.ts';
export * from './palette.ts';
export * from './editor-drag.ts';
export * from './editor-drag-step.ts';
export * from './editor-board-plane.ts';
export * from './handle-drag.ts';
export * from './fittings.ts';
export * from './graphic-types.ts';
export * from './graphic.ts';
export * from './graphic-decals.ts';
export * from './graphic-rows.ts';
export * from './glazing.ts';
export * from './front-style.ts';
export * from './front-style-types.ts';
export * from './front-style-pieces.ts';
export * from './spans.ts';
export * from './face-drag.ts';
export * from './templates.ts';
export * from './catalog.ts';
export * from './fillers.ts';
export * from './open.ts';
export * from './section-dims.ts';
export { FURNITURE_DISPLAY, FURNITURE_STYLE, withFurnitureDisplay } from './furniture-display.ts';
export { boardLabelAt, boardLabelText } from './board-label.ts';
export * from './board-outline.ts';
export { boardFaceOutline } from './board-points.ts';
export * from './board-edges.ts';
export * from './board-outline-block.ts';
export * from './part-path-block.ts';
export { PART_PLANES, PLANE_NAMES, type PartPlane } from './part-path.ts';
export { boardCorners, isRoundedCorner, type BoardCorner } from './board-corners.ts';
export { edgeProfileNote } from './edge-corners.ts';
export * from './profile-part.ts';
export * from './bent-board.ts';
export * from './slat-clad.ts';
export type { PartPathFollow } from './path-follow.ts';
export {
  isPartPick,
  partPickId,
  partSolidIds,
  pickedPartBox,
  pickedProfilePart,
  profilePickId,
} from './part-pick.ts';
export * from './table.ts';
export * from './table-shapes.ts';
export {
  barDims,
  barGaps,
  barRing,
  dragBar,
  gapAxis,
  isMovableBar,
  previewBar,
  snapNewBar,
  type BarGap,
  type BarSnap,
} from './table-leg-drag.ts';
export { planBar, type BarPlan } from './table-bar-add.ts';
export { barKeyOf, barsOf, hasLegs, isAddedBar } from './table-bar-edit.ts';
export { barKind, type BarKind as TableBarKind, type BarShape } from './table-bars.ts';
export * from './table-templates.ts';
export * from './item-fittings.ts';
export {
  MIN_LEAVES,
  MAX_LEAVES,
  isSlideWing,
  slideDir,
  slidingDefaults,
  slidingMount,
  wingIndex,
} from './sliding.ts';
export { slidingFacts } from './sliding-check.ts';
export { slidingSection, type SlidingSection } from './sliding-picture.ts';
export type { SectionRect } from './sliding-tracks.ts';
export * from './legs.ts';
export * from './leg-clear.ts';
export * from './leg-solids.ts';
export * from './leg-drag.ts';
export { fittingSide, fittingSides, hasSide } from './fitting-side.ts';
export { DEFAULT_RADIUS, topShapeOf, type TopShape } from './table-outline.ts';
export { kitState, type BenchState, type CounterState, type KitState } from './kit-state.ts';
export { KIT_BACK, KIT_SEAT, KIT_WORKTOP, kitBoard, kitOf } from './kit.ts';
export { BENCH_STORAGES, type BenchStorage } from './templates-kits.ts';
export { spaceDims, type SpaceDim } from './space-dims.ts';
