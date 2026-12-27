// Sestavy nábytku (A5) – veřejné rozhraní jádra pro web.
export {
  allAssemblies,
  assemblyMembers,
  assemblyOfMember,
  assemblyOfPart,
  assemblyPickIds,
  nearestAssemblies,
  pieceAssembly,
} from './members.ts';
export { memberMarks, orderedMembers } from './member-order.ts';
export { ROW_KINDS, rowWidths, type CabinetRowKind } from './row-kinds.ts';
export { hoodBlockers } from './hood-clash.ts';
export { straightRow } from './row-shift.ts';
export { assemblyWall, type WallBehind } from './wall-behind.ts';
export { assemblyBelongings, hoodsOver, itemsOnTop } from './deck-items.ts';
export { joinCandidates } from './join-candidates.ts';
export type { JoinCandidates } from './join-candidates.ts';
export { assemblyView, boxUnion, piecesAt } from './assembly-view.ts';
export type { AssemblyPiece, AssemblyView, AxisBoard, AxisBox } from './assembly-view.ts';
export { paramsOf as sharedParamsOf } from './shared-params.ts';
export { sharedPattern } from './shared-upholstery.ts';
export { plinthFindings, plinthMembers } from './plinth-legs.ts';
export { standingMembers } from './standing.ts';
export { sharedParts } from './shared-follow.ts';
export { plinthEndsMatter } from './side-cuts.ts';
export { sharedLengths } from './shared-schedule.ts';
export { assemblyAxis, rangeMembers, rowMembers, rowsOf } from './shared-range.ts';
export {
  alongShared,
  assemblySpans,
  dragSharedEnd,
  lengthwise,
  MIN_SHARED_LENGTH,
  sharedEndGrips,
} from './shared-ends.ts';
export { setSharedTempDim, sharedTempDims } from './shared-dims.ts';
export { assemblyDimSnap } from './dim-snap.ts';
export type { AssemblyDimSnap } from './dim-snap.ts';
export { assemblyDimMove, assemblyDimRefs, assemblyDims, dimEnds, dimHorizontal } from './user-dims.ts';
export type { AssemblyDimShown } from './user-dims.ts';
export type { SharedDimKey, SharedDimSet, SharedTempDim } from './shared-dims.ts';
export { dragPlinthSetback, plinthSetbackGrip } from './shared-setback.ts';
export type { PlinthSetbackDrag, PlinthSetbackGrip } from './shared-setback.ts';
export type { AxisSpan, SharedEnd, SharedEndDrag, SharedEndGrip, SharedEndInput } from './shared-ends.ts';
export {
  ASSEMBLY_DIM_VIEWS,
  MAX_BOARD_LENGTH,
  PLINTH_ENDS,
  PLINTH_RETURNS,
  SHARED_DEFAULTS,
  SHARED_FACES,
  SHARED_PART_KINDS,
  SHARED_PART_NAMES,
  SHARED_ROWS,
} from './types.ts';
export type {
  AssemblyDim,
  AssemblyDimRef,
  AssemblyDimView,
  FurnitureAssembly,
  PlinthEnds,
  PlinthReturns,
  SharedBinding,
  SharedFace,
  SharedPartKind,
  SharedRow,
} from './types.ts';
export { wholeKind, type WholeKind } from './whole-kind.ts';
export {
  assemblyWorktops,
  worktopCabinetsFor,
  worktopSkipped,
  worktopsOfAssembly,
} from './assembly-worktops.ts';
export type { AssemblyWorktop, AxisWorktopPiece } from './assembly-worktops.ts';
