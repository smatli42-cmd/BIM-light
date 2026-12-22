// Příkazy zábradlí (katalog-schodiste, S3) pro registr jádra.
import { railingCreate, railingCreateOnStair } from './create.ts';
import { railingDelete, railingSetEnd, railingUpdate } from './edit.ts';
import { RAILING_TYPE_COMMANDS } from './type.ts';
import { railingTypeSetProfile } from './profile.ts';
import { railingTypeDelete, railingTypeDuplicate, railingTypePurgeUnused } from './type-manage.ts';

export const RAILING_COMMANDS = [
  railingCreate,
  railingCreateOnStair,
  railingUpdate,
  railingSetEnd,
  railingDelete,
  ...RAILING_TYPE_COMMANDS,
  railingTypeDuplicate,
  railingTypeDelete,
  railingTypePurgeUnused,
  railingTypeSetProfile,
] as const;
