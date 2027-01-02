// Všechny příkazy jádra v jednom registru (základ 15a). Nový příkaz = nový soubor + řádek zde.
import { dimensionCreate } from './dimension/create.ts';
import { STAIR_COMMANDS } from './stair/all.ts';
import { RAILING_COMMANDS } from './railing/all.ts';
import { CABINET_COMMANDS } from './cabinet/all.ts';
import { FURNITURE_COMMANDS } from './furniture/marks.ts';
import { LABEL_COMMANDS } from './label/labels.ts';
import { LABEL_TYPE_COMMANDS } from './label/types.ts';
import { FURNITURE_DISTANCE_COMMANDS } from './furniture/distance.ts';
import { DISTRIBUTE_COMMANDS } from './edit/distribute.ts';
import { ELEMENT_DISTANCE_COMMANDS } from './edit/element-distance.ts';
import { ATYP_LIBRARY_COMMANDS } from './furniture/atyp-library.ts';
import { ITEM_COMMANDS } from './item/all.ts';
import { FOOTING_COMMANDS } from './footing/all.ts';
import { BEAM_BOX_COMMANDS } from './beam-box/all.ts';
import { CEILING_COMMANDS } from './ceiling/all.ts';
import { WORKTOP_COMMANDS } from './worktop/all.ts';
import { PIECE_DRAWING_COMMANDS } from './piece-drawing/all.ts';
import { ASSEMBLY_COMMANDS } from './assembly/all.ts';
import { CUTOUT_COMMANDS } from './cutout/cutout.ts';
import { cutoutAddShape, cutoutUpdate } from './cutout/shape.ts';
import { cutoutMove, cutoutPlace } from './cutout/place.ts';
import { VIEW_FOLDERS_COMMANDS } from './view-folder/all.ts';
import { ORGANIZER_MANY_COMMANDS } from './organizer/all.ts';
import { VIEW_COMMANDS } from './view/all.ts';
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
import { TEMPORARY_COMMANDS } from './view/temporary.ts';
import { HIDDEN_LINE_COMMANDS } from './view/hidden-lines.ts';
import { HIDDEN_COMMANDS } from './view/hidden.ts';
import { HIDE_CATEGORY_COMMANDS } from './view/hide-category.ts';
import { SET_HIDDEN_COMMANDS } from './view/set-hidden.ts';
import { wallConnect, wallDelete, wallDisconnect } from './wall/connect.ts';
import { wallCross, wallSetJoin } from './wall/join.ts';
import { wallSetJoinStyle } from './wall/join-style.ts';
import { wallCreate } from './wall/create.ts';
import { wallFrontCreate, wallFrontUpdate } from './wall-front/wall-front.ts';
import { wallChain } from './wall/chain.ts';
import { wallCopy } from './wall/copy.ts';
import { wallPaste } from './wall/paste.ts';
import { clipboardPaste } from './edit/clipboard.ts';
import { wallAlign, wallRectangle, wallTrimToCorner } from './wall/corner.ts';
import { wallMoveEndpoint, wallSetLength } from './wall/endpoint.ts';
import { wallMove, wallOffset, wallRotate } from './wall/move.ts';
import { wallScale } from './wall/scale.ts';
import { wallCurve, wallStraighten } from './wall/curve.ts';
import { wallRemoveTaper, wallSetTaper } from './wall/taper.ts';
import { wallSetCoping } from './parapet/coping.ts';
import { WALL_OUTLINE_COMMANDS } from './wall/outline-all.ts';
import { wallFlipSide, wallSetProperties, wallSetType } from './wall/properties.ts';
import { wallTypeSetMark, wallTypeSetProperties } from './wall-type/properties.ts';
import { TABLE_STYLE_COMMANDS } from './table-style/all.ts';
import { scheduleDuplicate } from './schedule/duplicate.ts';
import { scheduleCreate, scheduleDelete, scheduleUpdate } from './schedule/schedule.ts';
import { wallTagCreate, wallTagDelete, wallTagMove, wallTagTagAll } from './tag/tag.ts';
import {
  compositionDelete,
  compositionRename,
  compositionSetUse,
  wallTypeSetComposition,
} from './composition/composition.ts';
import { LAYER_TOOL_COMMANDS } from './composition/layer-tools.ts';
import { wallSetHeight, wallSetTopProfile } from './wall/height.ts';
import { wallAttachTop, wallDetachTop } from './wall/attach.ts';
import { WALL_ROOF_COMMANDS } from './wall/attach-roof.ts';
import { projectSetRoomAreaRules } from './project/room-area.ts';
import { projectSetRoofWindowRules } from './project/roof-window-rules.ts';
import { wallSplit } from './wall/split.ts';
import { wallMatchProperties } from './wall/match.ts';
import { wallDemolishPart } from './wall/demolish.ts';
import { wallDeleteNode } from './wall/merge.ts';
import { buildingTransform } from './edit/building.ts';
import { selectionDelete } from './edit/delete.ts';
import { elementExtend, elementTrim } from './edit/extend-trim.ts';
import { elementSetEdgeLevel } from './edit/edge-level.ts';
import { OPENING_COMMANDS } from './opening/all.ts';
import { WINDOW_COMMANDS } from './window/all.ts';
import { ROOF_WINDOW_COMMANDS } from './roof-window/place.ts';
import {
  materialCreate,
  materialDelete,
  materialDuplicate,
  materialPurgeUnused,
  materialUpdate,
} from './material/edit.ts';
import { wallTypeSetLayerMaterial } from './material/layer.ts';
import { materialCreateMany, materialLoad } from './material/many.ts';
import { APPEARANCE_COMMANDS } from './appearance/appearance.ts';
import { HATCH_COMMANDS } from './hatch/hatch.ts';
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
import { WALL_BAND_COMMANDS } from './wall-type/bands.ts';
import { wallTypeLoad } from './wall-type/load.ts';
import { SLAB_COMMANDS } from './slab/all.ts';
import { FLAT_ROOF_COMMANDS } from './flat-roof/drainage.ts';
import { ROOF_COMMANDS } from './roof/all.ts';
import { BEAM_COMMANDS } from './beam/all.ts';
import { ROOF_FRAME_COMMANDS } from './roof-frame/all.ts';
import { GROUP_COMMANDS } from './group/all.ts';
import { ROOM_COMMANDS } from './room/all.ts';
import { COVERING_COMMANDS } from './covering/all.ts';
import { ROOM_ELEVATION_COMMANDS } from './room-elevation/room-elevation.ts';
import { DRAWING_LAYER_COMMANDS } from './view/drawing-layers.ts';
import { roomElevationDuplicate } from './room-elevation/duplicate.ts';
import { ROOM_ELEVATION_VIEWPORT_COMMANDS } from './room-elevation/viewports.ts';
import { VIEW3D_COMMANDS } from './view-3d/all.ts';
import { SITE_PLAN_COMMANDS } from './site-plan/all.ts';
import { TERRAIN_COMMANDS } from './terrain/all.ts';
import { SURFACE_COMMANDS } from './surface/surface.ts';
import { SECTION_COMMANDS } from './section/all.ts';
import { ELECTRO_COMMANDS } from './electro/all.ts';
import { PROJECT_COMMANDS } from './project/all.ts';
import { DRAFT_COMMANDS } from './draft/draft.ts';
import { DRAFT_SHAPE_COMMANDS } from './draft/draw-shapes.ts';
import { DRAFT_TANGENT_COMMANDS } from './draft/draw-tangent.ts';
import { DRAFT_DIM_COMMANDS } from './draft/dims.ts';
import { BLOCK_COMMANDS } from './block/all.ts';
import { SYMBOL_COMMANDS } from './symbol/all.ts';
import { dxfImport } from './dxf/import.ts';
import { PROFILE_COMMANDS } from './profile/all.ts';
import { ANNOTATION_LAYER_COMMANDS } from './view/annotation-layers.ts';
import { SHEET_COMMANDS } from './sheet/all.ts';

export const CORE_COMMANDS = [
  ...PROJECT_COMMANDS,
  ...SHEET_COMMANDS,
  wallCreate,
  wallFrontCreate,
  wallFrontUpdate,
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
  wallSetCoping,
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
  projectSetRoofWindowRules,
  wallSetProperties,
  wallSplit,
  wallMatchProperties,
  wallDemolishPart,
  wallDeleteNode,
  buildingTransform,
  selectionDelete,
  elementExtend,
  elementTrim,
  elementSetEdgeLevel,
  wallConnect,
  wallCopy,
  wallPaste,
  clipboardPaste,
  wallTrimToCorner,
  wallAlign,
  wallRectangle,
  wallDisconnect,
  wallSetJoin,
  wallSetJoinStyle,
  wallCross,
  ...SLAB_COMMANDS,
  ...FLAT_ROOF_COMMANDS,
  ...ROOF_COMMANDS,
  ...BEAM_COMMANDS,
  ...ROOF_FRAME_COMMANDS,
  ...STAIR_COMMANDS,
  ...RAILING_COMMANDS,
  ...CABINET_COMMANDS,
  ...ITEM_COMMANDS,
  ...FURNITURE_COMMANDS,
  ...LABEL_COMMANDS,
  ...LABEL_TYPE_COMMANDS,
  ...FURNITURE_DISTANCE_COMMANDS,
  ...ELEMENT_DISTANCE_COMMANDS,
  ...DISTRIBUTE_COMMANDS,
  ...ATYP_LIBRARY_COMMANDS,
  ...WORKTOP_COMMANDS,
  ...FOOTING_COMMANDS,
  ...CEILING_COMMANDS,
  ...BEAM_BOX_COMMANDS,
  ...ASSEMBLY_COMMANDS,
  ...PIECE_DRAWING_COMMANDS,
  ...CUTOUT_COMMANDS,
  cutoutAddShape,
  cutoutUpdate,
  cutoutPlace,
  cutoutMove,
  ...GROUP_COMMANDS,
  ...ROOM_COMMANDS,
  ...COVERING_COMMANDS,
  ...ROOM_ELEVATION_COMMANDS,
  ...DRAWING_LAYER_COMMANDS,
  roomElevationDuplicate,
  ...ROOM_ELEVATION_VIEWPORT_COMMANDS,
  ...VIEW3D_COMMANDS,
  ...TERRAIN_COMMANDS,
  ...SITE_PLAN_COMMANDS,
  ...SURFACE_COMMANDS,
  ...TEMPORARY_COMMANDS,
  ...HIDDEN_COMMANDS,
  ...SET_HIDDEN_COMMANDS,
  ...HIDE_CATEGORY_COMMANDS,
  ...HIDDEN_LINE_COMMANDS,
  ...SECTION_COMMANDS,
  ...ELECTRO_COMMANDS,
  ...WINDOW_COMMANDS,
  ...ROOF_WINDOW_COMMANDS,
  ...DRAFT_COMMANDS,
  // Kreslení ED3 (docs/STAV-editor-2d.md).
  ...DRAFT_SHAPE_COMMANDS,
  ...DRAFT_TANGENT_COMMANDS,
  ...DRAFT_DIM_COMMANDS,
  ...BLOCK_COMMANDS,
  ...SYMBOL_COMMANDS,
  dxfImport,
  ...PROFILE_COMMANDS,
  ...ANNOTATION_LAYER_COMMANDS,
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
  ...VIEW_COMMANDS,
  ...VIEW_FOLDERS_COMMANDS,
  ...ORGANIZER_MANY_COMMANDS,
  materialCreate,
  materialDuplicate,
  materialUpdate,
  materialCreateMany,
  materialLoad,
  materialDelete,
  materialPurgeUnused,
  ...HATCH_COMMANDS,
  ...APPEARANCE_COMMANDS,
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
  scheduleDuplicate,
  scheduleDelete,
  ...TABLE_STYLE_COMMANDS,
  wallTagCreate,
  wallTagTagAll,
  wallTagMove,
  wallTagDelete,
  compositionRename,
  compositionSetUse,
  compositionDelete,
  ...LAYER_TOOL_COMMANDS,
  ...WALL_BAND_COMMANDS,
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
