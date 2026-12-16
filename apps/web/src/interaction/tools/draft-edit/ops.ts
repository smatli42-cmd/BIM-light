// Úpravy 2D kresby podle nástroje (sada DRAFT_EDIT_TOOLS, toolset.ts) – každý nástroj sady má popis zde.
import type { ToolId } from '../../types.ts';
import type { EditOp } from './op-types.ts';
import { BREAK, CHAMFER, EXPLODE, FILLET, JOIN, MATCH, OFFSET } from './ops-pick.ts';
import { GRID, MEASURE, POLAR, ROTATE, SCALE, STRETCH } from './ops-select.ts';
import { ARC_TANGENT, CIRCLE_TTR, ELLIPSE, HATCH_PICK, LINE_TT, POLYGON, SPLINE } from './ops-draw.ts';
import { COPY, MIRROR, MOVE } from './ops-move.ts';
import { EXTEND, TRIM } from './ops-trim.ts';
import { DIM_ALIGNED, DIM_ANGLE, DIM_ARC, DIM_DIAMETER, DIM_RADIUS, DIM_VALUE } from './ops-dim.ts';

export const EDIT_OPS: Readonly<Partial<Record<ToolId, EditOp>>> & { draftMeasure: EditOp } = {
  draftOffset: OFFSET,
  draftTrim: TRIM,
  draftExtend: EXTEND,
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
  // ED3, ED4.
  draftArcTangent: ARC_TANGENT,
  draftCircleTTR: CIRCLE_TTR,
  draftLineTT: LINE_TT,
  draftPolygon: POLYGON,
  draftEllipse: ELLIPSE,
  draftSpline: SPLINE,
  draftHatchPick: HATCH_PICK,
  draftMove: MOVE,
  draftCopy: COPY,
  draftMirror: MIRROR,
  draftDimAligned: DIM_ALIGNED,
  draftDimRadius: DIM_RADIUS,
  draftDimDiameter: DIM_DIAMETER,
  draftDimAngle: DIM_ANGLE,
  draftDimArc: DIM_ARC,
  draftDimValue: DIM_VALUE,
};
