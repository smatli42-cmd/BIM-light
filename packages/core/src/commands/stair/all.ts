// Příkazy schodiště (katalog-schodiste, S1) pro registr jádra.
import { STAIR_ASSEMBLY_COMMANDS } from './assembly.ts';
import { stairCreate } from './create.ts';
import { stairCreatePreset } from './create-preset.ts';
import { stairDimension } from './dimension.ts';
import { stairSection } from './section.ts';
import { stairSetDivision } from './division.ts';
import { stairSetStep } from './step.ts';
import { stairDelete, stairUpdate } from './edit.ts';
import { stairSetFootprint } from './footprint.ts';
import { STAIR_SUPPORT_COMMANDS } from './supports.ts';
import { styleSetStairSymbol } from './symbol.ts';
import { STAIR_TYPE_COMMANDS } from './type.ts';

export const STAIR_COMMANDS = [
  stairCreate,
  stairCreatePreset,
  stairUpdate,
  stairDelete,
  stairSetFootprint,
  stairSetDivision,
  stairSetStep,
  styleSetStairSymbol,
  stairDimension,
  stairSection,
  ...STAIR_SUPPORT_COMMANDS,
  ...STAIR_TYPE_COMMANDS,
  ...STAIR_ASSEMBLY_COMMANDS,
] as const;
