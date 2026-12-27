// Příkazy skříně na míru (návrh nábytku N1).
import { cabinetCreateFromTemplate, cabinetSetKit } from './kit.ts';
import { cabinetAddAccessory } from './accessory.ts';
import { cabinetCreate } from './create.ts';
import { cabinetTypeDelete, cabinetTypePlace, cabinetTypeSave } from './types-lib.ts';
import { cabinetAddBoard, cabinetDeleteBoards, cabinetRestoreBoards, cabinetSetBoard } from './boards.ts';
import { cabinetSetViewChains } from './view-chains.ts';
import { cabinetFitFillers } from './fillers.ts';
import { cabinetSetSliding } from './sliding.ts';
import { cabinetDoubleBar } from './spaces-double.ts';
import { cabinetSetHandle } from './handle.ts';
import { cabinetSetGlazing } from './glazing.ts';
import { frontStyleCreate, frontStyleDelete, frontStyleUpdate } from './front-style.ts';
import { cabinetSetFrontStyle } from './front-style-set.ts';
import { cabinetSetFrontLook } from './front-look.ts';
import { cabinetSetDrawerHeight } from './drawer-height.ts';
import {
  cabinetAddFitting,
  cabinetRemoveFitting,
  cabinetSetShelfSpans,
  cabinetUpdateFitting,
} from './fittings.ts';
import {
  cabinetAddDim,
  cabinetSetDim,
  cabinetDeleteDims,
  cabinetHideAutoDims,
  cabinetResetAutoDims,
} from './dims.ts';
import { assetAdd, assetRemove } from './asset.ts';
import { cabinetAddGraphic, cabinetRemoveGraphic, cabinetUpdateGraphic } from './graphics.ts';
import { cabinetPaint } from './paint.ts';
import { cabinetLockDim, cabinetSetDimValue } from './dim-value.ts';
import { cabinetAddBoardAt, cabinetSetBoardEdge, cabinetSplitBoard } from './board-tools.ts';
import { cabinetFromTemplate } from './template.ts';
import { cabinetSetRails } from './rails.ts';
import { cabinetRoundCorners } from './board-corners.ts';
import { cabinetApplyBoardOutline, cabinetEditBoardOutline, cabinetSetBoardOutline } from './outline.ts';
import { cabinetSetEdgeProfile } from './edge-profile.ts';
import {
  cabinetAddProfilePart,
  cabinetApplyProfilePath,
  cabinetDeleteProfilePart,
  cabinetSetProfilePart,
} from './profile-parts.ts';
import { cabinetEditProfilePath } from './profile-path.ts';
import { cabinetAddBentBoard, cabinetDeleteBentBoard, cabinetSetBentBoard } from './bent-boards.ts';
import { cabinetAddLedge } from './ledge.ts';
import { cabinetApplyBentPath, cabinetEditBentPath } from './bent-path-edit.ts';
import { cabinetAddSlats, cabinetDeleteSlats, cabinetSetSlats } from './slats.ts';
import {
  cabinetMergeFront,
  cabinetSetFrontSize,
  cabinetSetFrontsIndependent,
  cabinetSplitFront,
} from './fronts.ts';
import { cabinetSetFront } from './front-set.ts';
import { cabinetSetEditorCut } from './editor.ts';
import { cabinetSetCorpus, cabinetSetRole, cabinetUpdate } from './edit.ts';
import { cabinetSetPlinth } from './plinth.ts';
import { cabinetSetUnderside } from './underside.ts';
import { cabinetSetSlope } from './slope.ts';
import { cabinetCreateTable, cabinetSetTable } from './table.ts';
import { cabinetAddTableLeg, cabinetSetTableLeg } from './table-legs.ts';
import { cabinetCreateTop } from './top.ts';
import { cabinetAddInside, cabinetEqualizeSpaces, cabinetJoinSpaces } from './inside.ts';
import { cabinetStepInside } from './step-inside.ts';
import { cabinetMergeSpace, cabinetSetSpace, cabinetSetSpaceSize, cabinetSplitSpace } from './spaces.ts';

export const CABINET_COMMANDS = [
  cabinetCreate,
  cabinetCreateTable,
  cabinetCreateTop,
  cabinetSetTable,
  cabinetSetTableLeg,
  cabinetAddTableLeg,
  cabinetUpdate,
  cabinetSetCorpus,
  cabinetSetPlinth,
  cabinetSetUnderside,
  cabinetSetRole,
  cabinetSetBoard,
  cabinetAddBoard,
  cabinetAddAccessory,
  cabinetCreateFromTemplate,
  cabinetSetKit,
  cabinetDeleteBoards,
  cabinetRestoreBoards,
  cabinetFitFillers,
  cabinetSetViewChains,
  cabinetSetDim,
  cabinetTypeSave,
  cabinetTypePlace,
  cabinetTypeDelete,
  cabinetSetSlope,
  cabinetSplitSpace,
  cabinetMergeSpace,
  cabinetSetSpace,
  cabinetSetSpaceSize,
  cabinetAddInside,
  cabinetEqualizeSpaces,
  cabinetJoinSpaces,
  cabinetStepInside,
  cabinetSetEditorCut,
  cabinetAddDim,
  cabinetDeleteDims,
  cabinetHideAutoDims,
  cabinetDoubleBar,
  cabinetSetHandle,
  cabinetResetAutoDims,
  cabinetPaint,
  cabinetFromTemplate,
  cabinetSetGlazing,
  cabinetSetFrontStyle,
  cabinetSetFrontLook,
  frontStyleCreate,
  frontStyleUpdate,
  frontStyleDelete,
  cabinetAddFitting,
  cabinetUpdateFitting,
  cabinetRemoveFitting,
  assetAdd,
  assetRemove,
  cabinetAddGraphic,
  cabinetUpdateGraphic,
  cabinetRemoveGraphic,
  cabinetSetShelfSpans,
  cabinetSetDimValue,
  cabinetLockDim,
  cabinetSetBoardEdge,
  cabinetSplitBoard,
  cabinetAddBoardAt,
  cabinetSetRails,
  cabinetSetFrontsIndependent,
  cabinetSplitFront,
  cabinetMergeFront,
  cabinetSetFront,
  cabinetSetFrontSize,
  cabinetSetDrawerHeight,
  cabinetSetBoardOutline,
  cabinetEditBoardOutline,
  cabinetApplyBoardOutline,
  cabinetRoundCorners,
  cabinetSetEdgeProfile,
  cabinetAddProfilePart,
  cabinetSetProfilePart,
  cabinetDeleteProfilePart,
  cabinetEditProfilePath,
  cabinetApplyProfilePath,
  cabinetAddBentBoard,
  cabinetAddLedge,
  cabinetSetBentBoard,
  cabinetDeleteBentBoard,
  cabinetEditBentPath,
  cabinetApplyBentPath,
  cabinetAddSlats,
  cabinetSetSlats,
  cabinetDeleteSlats,
  cabinetSetSliding,
] as const;
