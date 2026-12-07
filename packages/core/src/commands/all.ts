// Všechny příkazy jádra v jednom registru (základ 15a). Nový příkaz = nový soubor + řádek zde.
import { dimensionCreate } from './dimension/create.ts';
import { STAIR_COMMANDS } from './stair/all.ts';
import { RAILING_COMMANDS } from './railing/all.ts';
import { STYLE_PART_COMMANDS } from './view/parts.ts';
import { styleSetDimensionSettings, styleSetDrawingFont } from './view/dimension-settings.ts';
import {
  dimensionDelete,
  dimensionSetAlignGroup,
  dimensionSetLocked,
  dimensionSetOffset,
  dimensionSetText,
  dimensionSetTextShift,
} from './dimension/edit.ts';
import { dimensionSetValue } from './dimension/set-value.ts';
import { dimensionEqualize } from './dimension/equalize.ts';
import { dimensionWholeWall } from './dimension/whole-wall.ts';
import { dimensionOpenings } from './dimension/openings.ts';
import { dimensionCreateSet, dimensionFlipSide, dimensionPlace } from './dimension/place.ts';
import { CORE_QUERIES } from '../queries/all.ts';
import { CommandRegistry } from './registry.ts';
import { displayImport, displaySetPenWidth, styleSaveFromView, styleSetHatchScale } from './view/display.ts';
import { displaySetPaperSizes } from './view/paper-sizes.ts';
import { styleSetWallDrawing } from './view/wall-drawing.ts';
import { viewSetPhaseFilter } from './view/phase.ts';
import { TEMPORARY_COMMANDS } from './view/temporary.ts';
import { HIDDEN_COMMANDS } from './view/hidden.ts';
import { elementSetGraphicOverride } from './view/overrides.ts';
import { viewDelete, viewLoadSettings, viewRename, viewSave } from './view/saved.ts';
import {
  viewCreate,
  viewResetToStyle,
  viewSetLayerCombination,
  viewSetLayerStates,
  viewSetActiveAnnotationLayer,
  viewSetDetail,
  viewSetLayerState,
  viewSetOverrideCombination,
  viewSetScale,
  viewSetStyle,
} from './view/view.ts';
import { wallConnect, wallDelete, wallDisconnect } from './wall/connect.ts';
import { wallCross, wallSetJoin } from './wall/join.ts';
import { wallSetJoinStyle } from './wall/join-style.ts';
import { wallCreate } from './wall/create.ts';
import { wallChain } from './wall/chain.ts';
import { wallCopy } from './wall/copy.ts';
import { wallPaste } from './wall/paste.ts';
import { wallAlign, wallRectangle, wallTrimToCorner } from './wall/corner.ts';
import { wallMoveEndpoint, wallSetLength } from './wall/endpoint.ts';
import { wallMove, wallOffset, wallRotate } from './wall/move.ts';
import { wallScale } from './wall/scale.ts';
import { wallCurve, wallStraighten } from './wall/curve.ts';
import { wallRemoveTaper, wallSetTaper } from './wall/taper.ts';
import { WALL_OUTLINE_COMMANDS } from './wall/outline-all.ts';
import { wallFlipSide, wallSetProperties, wallSetType } from './wall/properties.ts';
import { wallTypeSetMark, wallTypeSetProperties } from './wall-type/properties.ts';
import { scheduleCreate, scheduleDelete, scheduleUpdate } from './schedule/schedule.ts';
import { wallTagCreate, wallTagDelete, wallTagMove, wallTagTagAll } from './tag/tag.ts';
import {
  compositionDelete,
  compositionRename,
  compositionSetUse,
  wallTypeSetComposition,
} from './composition/composition.ts';
import { wallSetHeight, wallSetTopProfile } from './wall/height.ts';
import { wallAttachTop, wallDetachTop } from './wall/attach.ts';
import { WALL_ROOF_COMMANDS } from './wall/attach-roof.ts';
import { projectSetRoomAreaRules } from './project/room-area.ts';
import { wallSplit } from './wall/split.ts';
import { wallMatchProperties } from './wall/match.ts';
import { wallDemolishPart } from './wall/demolish.ts';
import { wallDeleteNode } from './wall/merge.ts';
import { selectionDelete } from './edit/delete.ts';
import { elementExtend, elementTrim } from './edit/extend-trim.ts';
import { elementSetEdgeLevel } from './edit/edge-level.ts';
import { OPENING_COMMANDS } from './opening/all.ts';
import { WINDOW_COMMANDS } from './window/all.ts';
import { viewSetCutPlane } from './view/cut-plane.ts';
import { materialCreate, materialDelete, materialDuplicate, materialUpdate } from './material/edit.ts';
import { wallTypeSetLayerMaterial } from './material/layer.ts';
import { PRIORITY_COMMANDS } from './material/priorities.ts';
import { wallSetReferenceLine, wallSetThickness } from './wall/thickness.ts';
import {
  wallTypeCreate,
  wallTypeDelete,
  wallTypeDuplicate,
  wallTypePurgeUnused,
  wallTypeRename,
} from './wall-type/edit.ts';
import {
  wallTypeAddLayer,
  wallTypeMoveLayer,
  wallTypeRemoveLayer,
  wallTypeUpdateLayer,
} from './wall-type/layers.ts';
import { wallTypeLoad } from './wall-type/load.ts';
import { SLAB_COMMANDS } from './slab/all.ts';
import { ROOF_COMMANDS } from './roof/all.ts';
import { BEAM_COMMANDS } from './beam/all.ts';
import { ROOF_FRAME_COMMANDS } from './roof-frame/all.ts';
import { GROUP_COMMANDS } from './group/all.ts';
import { ROOM_COMMANDS } from './room/all.ts';
import { COVERING_COMMANDS } from './covering/all.ts';
import { ROOM_ELEVATION_COMMANDS } from './room-elevation/room-elevation.ts';
import { VIEW3D_COMMANDS } from './view-3d/all.ts';
import { SECTION_COMMANDS } from './section/all.ts';
import { ELECTRO_COMMANDS } from './electro/all.ts';
import { PROJECT_COMMANDS } from './project/all.ts';
import { DRAFT_COMMANDS } from './draft/draft.ts';

export const CORE_COMMANDS = [
  ...PROJECT_COMMANDS,
  wallCreate,
  wallChain,
  wallDelete,
  wallMove,
  wallRotate,
  wallScale,
  wallOffset,
  wallMoveEndpoint,
  wallSetLength,
  wallFlipSide,
  wallCurve,
  wallStraighten,
  wallSetTaper,
  wallRemoveTaper,
  ...WALL_OUTLINE_COMMANDS,
  wallSetType,
  wallSetThickness,
  wallSetReferenceLine,
  wallSetHeight,
  wallSetTopProfile,
  wallAttachTop,
  wallDetachTop,
  ...WALL_ROOF_COMMANDS,
  projectSetRoomAreaRules,
  wallSetProperties,
  wallSplit,
  wallMatchProperties,
  wallDemolishPart,
  wallDeleteNode,
  selectionDelete,
  elementExtend,
  elementTrim,
  elementSetEdgeLevel,
  wallConnect,
  wallCopy,
  wallPaste,
  wallTrimToCorner,
  wallAlign,
  wallRectangle,
  wallDisconnect,
  wallSetJoin,
  wallSetJoinStyle,
  wallCross,
  ...SLAB_COMMANDS,
  ...ROOF_COMMANDS,
  ...BEAM_COMMANDS,
  ...ROOF_FRAME_COMMANDS,
  ...STAIR_COMMANDS,
  ...RAILING_COMMANDS,
  ...GROUP_COMMANDS,
  ...ROOM_COMMANDS,
  ...COVERING_COMMANDS,
  ...ROOM_ELEVATION_COMMANDS,
  ...VIEW3D_COMMANDS,
  ...TEMPORARY_COMMANDS,
  ...HIDDEN_COMMANDS,
  ...SECTION_COMMANDS,
  ...ELECTRO_COMMANDS,
  ...WINDOW_COMMANDS,
  ...DRAFT_COMMANDS,
  ...OPENING_COMMANDS,
  dimensionCreate,
  dimensionDelete,
  dimensionSetLocked,
  dimensionSetValue,
  dimensionSetOffset,
  dimensionSetText,
  dimensionSetTextShift,
  dimensionSetAlignGroup,
  dimensionPlace,
  dimensionCreateSet,
  dimensionFlipSide,
  dimensionEqualize,
  dimensionWholeWall,
  dimensionOpenings,
  viewCreate,
  viewSave,
  viewLoadSettings,
  viewRename,
  viewDelete,
  viewSetStyle,
  viewSetScale,
  viewSetLayerState,
  viewSetLayerCombination,
  viewSetLayerStates,
  viewSetOverrideCombination,
  viewSetDetail,
  viewResetToStyle,
  viewSetActiveAnnotationLayer,
  viewSetCutPlane,
  elementSetGraphicOverride,
  styleSaveFromView,
  ...STYLE_PART_COMMANDS,
  styleSetDimensionSettings,
  styleSetDrawingFont,
  styleSetHatchScale,
  styleSetWallDrawing,
  viewSetPhaseFilter,
  displayImport,
  displaySetPenWidth,
  displaySetPaperSizes,
  materialCreate,
  materialDuplicate,
  materialUpdate,
  materialDelete,
  ...PRIORITY_COMMANDS,
  wallTypeSetLayerMaterial,
  wallTypeCreate,
  wallTypeDuplicate,
  wallTypeRename,
  wallTypeDelete,
  wallTypePurgeUnused,
  wallTypeLoad,
  wallTypeAddLayer,
  wallTypeRemoveLayer,
  wallTypeMoveLayer,
  wallTypeSetProperties,
  wallTypeSetMark,
  scheduleCreate,
  scheduleUpdate,
  scheduleDelete,
  wallTagCreate,
  wallTagTagAll,
  wallTagMove,
  wallTagDelete,
  compositionRename,
  compositionSetUse,
  compositionDelete,
  wallTypeSetComposition,
  wallTypeUpdateLayer,
];

/** Registr se všemi příkazy jádra. */
export function createCoreRegistry(): CommandRegistry {
  const r = new CommandRegistry();
  for (const c of CORE_COMMANDS) r.register(c);
  for (const q of CORE_QUERIES) r.registerQuery(q);
  return r;
}
