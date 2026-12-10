// Příkazy skříně na míru (návrh nábytku N1).
import { cabinetCreate } from './create.ts';
import { cabinetSetBoard, cabinetSetCorpus, cabinetSetRole, cabinetUpdate } from './edit.ts';

export const CABINET_COMMANDS = [
  cabinetCreate,
  cabinetUpdate,
  cabinetSetCorpus,
  cabinetSetRole,
  cabinetSetBoard,
] as const;
