// Příkazy skříně na míru (návrh nábytku N1).
import { cabinetCreate } from './create.ts';
import { cabinetLibraryPlace, cabinetLibrarySave, cabinetLibraryUpdate } from './library.ts';
import { cabinetTypeDelete, cabinetTypePlace, cabinetTypeSave } from './types-lib.ts';
import { cabinetAddBoard, cabinetDeleteBoards, cabinetRestoreBoards, cabinetSetBoard } from './boards.ts';
import { cabinetCreateDrawingViews, cabinetSetViewChains } from './drawing.ts';
import { cabinetFitFillers } from './fillers.ts';
import { cabinetDoubleBar } from './spaces-double.ts';
import { cabinetSetHandle } from './handle.ts';
import { cabinetSetGlazing } from './glazing.ts';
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
import { cabinetPaint } from './paint.ts';
import { cabinetFromTemplate } from './template.ts';
import { cabinetSetEditorCut } from './editor.ts';
import { cabinetSetCorpus, cabinetSetRole, cabinetUpdate } from './edit.ts';
import { cabinetSetSlope } from './slope.ts';
import { cabinetMergeSpace, cabinetSetSpace, cabinetSetSpaceSize, cabinetSplitSpace } from './spaces.ts';

export const CABINET_COMMANDS = [
  cabinetCreate,
  cabinetUpdate,
  cabinetSetCorpus,
  cabinetSetRole,
  cabinetSetBoard,
  cabinetAddBoard,
  cabinetDeleteBoards,
  cabinetRestoreBoards,
  cabinetFitFillers,
  cabinetCreateDrawingViews,
  cabinetSetViewChains,
  cabinetSetDim,
  cabinetTypeSave,
  cabinetTypePlace,
  cabinetTypeDelete,
  cabinetLibrarySave,
  cabinetLibraryPlace,
  cabinetLibraryUpdate,
  cabinetSetSlope,
  cabinetSplitSpace,
  cabinetMergeSpace,
  cabinetSetSpace,
  cabinetSetSpaceSize,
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
  cabinetAddFitting,
  cabinetUpdateFitting,
  cabinetRemoveFitting,
  cabinetSetShelfSpans,
] as const;
