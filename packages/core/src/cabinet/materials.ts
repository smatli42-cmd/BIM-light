// Materiál dílce: vlastní materiál dílce, jinak materiál jeho role ve skříni.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { frontStyleMaterialIds } from './front-style.ts';
import type { Board, Cabinet } from './types.ts';

export const boardMaterialId = (c: Cabinet, b: Board): Id | null =>
  b.materialId !== undefined ? b.materialId : (c.roles[b.role]?.materialId ?? null);

/**
 * Všechny materiály skříně (funkce grafiky, výkaz materiálů); ohýbané desky a lamely A3d, styly čel A3c
 * (bez modelu jen prosklení E4c).
 */
export const cabinetMaterialIds = (c: Cabinet, model?: Model): Id[] => [
  ...new Set(
    [
      ...c.boards.map((b) => boardMaterialId(c, b)),
      ...frontStyleMaterialIds(model, c),
      ...(c.bentBoards ?? []).flatMap((b) => [b.materialId, b.bend.materialId]),
      ...(c.slatClads ?? []).flatMap((s) => [s.materialId, s.backing?.materialId]),
    ].filter((x): x is Id => !!x),
  ),
];
