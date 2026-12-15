// Úpravy 2D kresby podle nástroje (sada DRAFT_EDIT_TOOLS, toolset.ts) – každý nástroj sady má popis zde.
import type { ToolId } from '../../types.ts';
import type { EditOp } from './op-types.ts';
import { BREAK, CHAMFER, EXPLODE, FILLET, JOIN, MATCH, OFFSET } from './ops-pick.ts';
import { GRID, MEASURE, POLAR, ROTATE, SCALE, STRETCH } from './ops-select.ts';

export const EDIT_OPS: Readonly<Partial<Record<ToolId, EditOp>>> & { draftMeasure: EditOp } = {
  draftOffset: OFFSET,
  draftFillet: FILLET,
  draftChamfer: CHAMFER,
  draftBreak: BREAK,
  draftJoin: JOIN,
  draftExplode: EXPLODE,
  draftRotate: ROTATE,
  draftScale: SCALE,
  draftStretch: STRETCH,
  draftPolar: POLAR,
  draftGrid: GRID,
  draftMatch: MATCH,
  draftMeasure: MEASURE,
};
