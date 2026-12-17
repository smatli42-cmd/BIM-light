// Příkazy pohledů, stylů a nastavení zobrazení (základy 26–32) jako jedna skupina registru (základ 15a);
// pořadí v registru beze změny. Nový příkaz zobrazení = nový soubor + řádek zde.
import {
  styleSetDimensionSettings,
  styleSetDrawingFont,
  styleSetTextSettings,
} from './dimension-settings.ts';
import { displayImport, displaySetPenWidth, styleSaveFromView, styleSetHatchScale } from './display.ts';
import { displaySetPaperSizes } from './paper-sizes.ts';
import { DISPLAY_ITEM_COMMANDS } from './items.ts';
import { displaySetHiddenEdges } from './hidden-edges.ts';
import { STYLE_PART_COMMANDS } from './parts.ts';
import { STYLE_MANAGE_COMMANDS } from './style-manage.ts';
import { LAYER_COMBINATION_COMMANDS } from './layer-combinations.ts';
import { STYLE_OPTION_COMMANDS } from './style-options.ts';
import { styleSetWallDrawing } from './wall-drawing.ts';
import { viewSetPhaseFilter } from './phase.ts';
import { elementSetGraphicOverride } from './overrides.ts';
import { viewDelete, viewLoadSettings, viewRename, viewSave } from './saved.ts';
import { viewSetCutPlane } from './cut-plane.ts';
import { VIEW_FOLDER_COMMANDS } from './view-folders.ts';
import { VIEW_OVERRIDE_COMMANDS } from './view-overrides.ts';
import {
  viewCreate,
  viewResetToStyle,
  viewSetLayerStates,
  viewSetActiveAnnotationLayer,
  viewSetDetail,
  viewSetLayerState,
  viewSetOverrideCombination,
  viewSetScale,
  viewSetStyle,
} from './view.ts';

export const VIEW_COMMANDS = [
  viewCreate,
  viewSave,
  viewLoadSettings,
  viewRename,
  viewDelete,
  viewSetStyle,
  viewSetScale,
  viewSetLayerState,
  viewSetLayerStates,
  viewSetOverrideCombination,
  viewSetDetail,
  viewResetToStyle,
  viewSetActiveAnnotationLayer,
  viewSetCutPlane,
  elementSetGraphicOverride,
  styleSaveFromView,
  ...STYLE_PART_COMMANDS,
  ...STYLE_MANAGE_COMMANDS,
  ...STYLE_OPTION_COMMANDS,
  ...LAYER_COMBINATION_COMMANDS,
  styleSetDimensionSettings,
  styleSetDrawingFont,
  styleSetTextSettings,
  styleSetHatchScale,
  styleSetWallDrawing,
  viewSetPhaseFilter,
  displayImport,
  displaySetPenWidth,
  displaySetPaperSizes,
  ...DISPLAY_ITEM_COMMANDS,
  displaySetHiddenEdges,
  ...VIEW_OVERRIDE_COMMANDS,
  ...VIEW_FOLDER_COMMANDS,
];
