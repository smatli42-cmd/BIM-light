// Materiál dílce: vlastní materiál dílce, jinak materiál jeho role ve skříni.
import type { Id } from '../ids/index.ts';
import { glazingMaterialIds } from './glazing.ts';
import type { Board, Cabinet } from './types.ts';

export const boardMaterialId = (c: Cabinet, b: Board): Id | null =>
  b.materialId !== undefined ? b.materialId : (c.roles[b.role]?.materialId ?? null);

/** Všechny materiály skříně (funkce grafiky, výkaz materiálů). */
export const cabinetMaterialIds = (c: Cabinet): Id[] => [
  ...new Set([
    ...c.boards.map((b) => boardMaterialId(c, b)).filter((x): x is Id => !!x),
    ...glazingMaterialIds(c),
  ]),
];
