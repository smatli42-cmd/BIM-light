// Příkazy sestav nábytku (A5).
import {
  assemblyAddMember,
  assemblyCreate,
  assemblyDissolve,
  assemblyRemoveMember,
  assemblySetName,
} from './edit.ts';
import { assemblyAddDim, assemblyDeleteDims, assemblySetDimValue } from './dims.ts';
import { assemblyCreateDrawingViews } from './drawing.ts';
import { assemblyCreateRow } from './row-create.ts';
import { assemblySetMaterial } from './row-material.ts';
import { assemblyAddCabinet, assemblyMoveMember, assemblySetSize } from './row-edit.ts';
import { assemblySetPlinthStyle } from './plinth.ts';
import { assemblyAddSharedPart, assemblyRemoveSharedPart, assemblyUpdateSharedPart } from './shared-part.ts';
import { assemblySetUnderside } from './underside.ts';

export const ASSEMBLY_COMMANDS = [
  assemblyCreate,
  assemblyCreateRow,
  assemblyAddCabinet,
  assemblyMoveMember,
  assemblySetSize,
  assemblySetMaterial,
  assemblyAddMember,
  assemblyRemoveMember,
  assemblyAddSharedPart,
  assemblyUpdateSharedPart,
  assemblyRemoveSharedPart,
  assemblySetName,
  assemblyDissolve,
  assemblyCreateDrawingViews,
  assemblyAddDim,
  assemblyDeleteDims,
  assemblySetDimValue,
  assemblySetPlinthStyle,
  assemblySetUnderside,
];
