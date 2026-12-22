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
import { assemblySetPlinthStyle } from './plinth.ts';
import { assemblyAddSharedPart, assemblyRemoveSharedPart, assemblyUpdateSharedPart } from './shared-part.ts';

export const ASSEMBLY_COMMANDS = [
  assemblyCreate,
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
];
