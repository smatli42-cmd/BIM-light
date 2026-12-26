// Materiály skříně: dílce mají vlastní materiál, jinak materiál své role.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { frontStyleMaterialIds } from './front-style.ts';
import type { Board, Cabinet } from './types.ts';

/** Typy vlastních dílů skříně: podnož, nohy z AI, podpěry polic a čalounění (úchytky mají pravidla čel). */
export const partTypeIds = (c: Pick<Cabinet, 'table' | 'fittings' | 'profileParts'>): Id[] =>
  [
    c.table?.baseTypeId,
    ...(c.fittings ?? []).map((f) => f.typeId),
    ...(c.profileParts ?? []).map((p) => p.typeId),
  ].filter((x): x is Id => !!x);

/** Materiál dílce. */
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
      ...(c.profileParts ?? []).map((p) => p.materialId ?? c.roles[p.role]?.materialId),
      ...(c.bentBoards ?? []).flatMap((b) => [b.materialId, b.bend.materialId]),
      ...(c.slatClads ?? []).flatMap((s) => [s.materialId, s.backing?.materialId]),
      ...partTypeIds(c).flatMap((id) => Object.values(model?.itemTypes[id]?.materials ?? {})),
    ].filter((x): x is Id => !!x),
  ),
];
