// Všechny příkazy 3D pohledu pohromadě (registr jádra je přidá najednou).
import {
  view3dSetLayerState,
  view3dSetLayerStates,
  view3dSetPhaseFilter,
  view3dSetStyle,
} from './display.ts';
import {
  view3dSetCutPlane,
  view3dSetGrid,
  view3dSetProjection,
  view3dSetRenderMode,
  view3dSetSun,
  view3dSetTileJoints,
  view3dSetSurfacePatterns,
} from './look.ts';
import { view3dSetCamera, view3dSetOpenCabinets, view3dSetScale } from './camera.ts';
import { view3dCreate } from './create.ts';
import { view3dDelete, view3dRename, view3dSetSectionBox, view3dSetStoreys } from './view-3d.ts';
import { view3dCutBySection } from './cut-section.ts';
import { view3dSetTerrain } from './terrain.ts';

export const VIEW3D_COMMANDS = [
  view3dCreate,
  view3dRename,
  view3dDelete,
  view3dSetStoreys,
  view3dSetSectionBox,
  view3dSetStyle,
  view3dSetPhaseFilter,
  view3dSetLayerState,
  view3dSetLayerStates,
  view3dSetProjection,
  view3dSetRenderMode,
  view3dSetSun,
  view3dSetCutPlane,
  view3dCutBySection,
  view3dSetGrid,
  view3dSetTileJoints,
  view3dSetSurfacePatterns,
  view3dSetCamera,
  view3dSetScale,
  view3dSetOpenCabinets,
  view3dSetTerrain,
] as const;
