// Příkazy kaslíku na trám (navrh-rovny-podhled.md).
import { beamBoxCreate } from './create.ts';
import { beamBoxDelete, beamBoxSetHost, beamBoxUpdate } from './edit.ts';

export const BEAM_BOX_COMMANDS = [beamBoxCreate, beamBoxUpdate, beamBoxSetHost, beamBoxDelete];
