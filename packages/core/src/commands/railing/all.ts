// Příkazy zábradlí (katalog-schodiste, S3) pro registr jádra.
import { railingCreate, railingCreateOnStair } from './create.ts';
import { railingDelete, railingUpdate } from './edit.ts';
import { RAILING_TYPE_COMMANDS } from './type.ts';

export const RAILING_COMMANDS = [
  railingCreate,
  railingCreateOnStair,
  railingUpdate,
  railingDelete,
  ...RAILING_TYPE_COMMANDS,
] as const;
