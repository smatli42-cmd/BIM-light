// Příkazy projektu: podlaží (nové, vložit nad / pod, duplikovat, upravit, smazat) a poloha ve světě.
// Vyčleněno z commands/all.ts (základ 33) při správě podlaží 2026-12-01.
import { PROJECT_INFO_COMMANDS } from './info.ts';
import { projectApplyStandards, projectLinkTemplate } from './standards.ts';
import { storeyDuplicate } from './storey-duplicate.ts';
import { storeyDelete, storeyUpdate } from './storey-edit.ts';
import { storeyInsert } from './storey-insert.ts';
import { projectSetGeoreference, storeyCreate } from './storey.ts';

export const PROJECT_COMMANDS = [
  storeyCreate,
  storeyUpdate,
  storeyDelete,
  storeyInsert,
  storeyDuplicate,
  projectSetGeoreference,
  projectApplyStandards,
  projectLinkTemplate,
  ...PROJECT_INFO_COMMANDS,
] as const;
