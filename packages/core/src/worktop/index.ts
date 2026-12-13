// Pracovní deska (navrh-editor-skrine 7.2 bod 4, etapa E4e).
export * from './types.ts';
export {
  allWorktops,
  worktopCabinets,
  worktopGeometry,
  type WorktopGeometry,
  type WorktopPiece,
} from './geometry.ts';
export { worktopFacts, drawWorktopPlan } from './draw-view.ts';
export { worktopSolids, type WorktopSolid } from './solids.ts';
export { worktopsAt, worktopOutlines } from './pick.ts';
