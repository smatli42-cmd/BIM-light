// Příkazy profilů (atyp A3a, navrh-atyp-nabytek-2 3.2): knihovna projektu a editor kresleného profilu.
import { PROFILE_EDIT_COMMANDS } from './edit.ts';
import { PROFILE_LIBRARY_COMMANDS } from './library.ts';

export const PROFILE_COMMANDS = [...PROFILE_LIBRARY_COMMANDS, ...PROFILE_EDIT_COMMANDS] as const;
