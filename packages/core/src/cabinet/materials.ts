// Materiál dílce: vlastní materiál dílce, jinak materiál jeho role ve skříni.
import type { Id } from '../ids/index.ts';
import { glazingMaterialIds } from './glazing.ts';
import type { Board, Cabinet } from './types.ts';

export const boardMaterialId = (c: Cabinet, b: Board): Id | null =>
  b.materialId !== undefined ? b.materialId : (c.roles[b.role]?.materialId ?? null);

/** Všechny materiály skříně (funkce grafiky, výkaz materiálů); ohýbané desky a lamely A3d. */
export const cabinetMaterialIds = (c: Cabinet): Id[] => [
  ...new Set(
    [
      ...c.boards.map((b) => boardMaterialId(c, b)),
      ...glazingMaterialIds(c),
      ...(c.bentBoards ?? []).flatMap((b) => [b.materialId, b.bend.materialId]),
      ...(c.slatClads ?? []).flatMap((s) => [s.materialId, s.backing?.materialId]),
    ].filter((x): x is Id => !!x),
  ),
];
