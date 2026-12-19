// Příkazy sestav nábytku (A5).
import {
  assemblyAddMember,
  assemblyCreate,
  assemblyDissolve,
  assemblyRemoveMember,
  assemblySetName,
} from './edit.ts';
import { assemblyCreateDrawingViews } from './drawing.ts';
import { assemblyAddSharedPart } from './shared-part.ts';

export const ASSEMBLY_COMMANDS = [
  assemblyCreate,
  assemblyAddMember,
  assemblyRemoveMember,
  assemblyAddSharedPart,
  assemblySetName,
  assemblyDissolve,
  assemblyCreateDrawingViews,
];
