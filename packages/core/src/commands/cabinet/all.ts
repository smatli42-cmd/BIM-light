// Příkazy skříně na míru (návrh nábytku N1).
import { cabinetCreate } from './create.ts';
import { cabinetAddBoard, cabinetDeleteBoards, cabinetSetBoard } from './boards.ts';
import { cabinetSetCorpus, cabinetSetRole, cabinetUpdate } from './edit.ts';

export const CABINET_COMMANDS = [
  cabinetCreate,
  cabinetUpdate,
  cabinetSetCorpus,
  cabinetSetRole,
  cabinetSetBoard,
  cabinetAddBoard,
  cabinetDeleteBoards,
] as const;
