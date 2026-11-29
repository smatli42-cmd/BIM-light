// Kopie obsahu skupiny shodností (posun, otočení, zrcadlení) přes službu přesunu a kopie K1.
// Posun: všechny druhy prvků (copySelection – stěny s otvory, desky, střechy, trámy, místnosti, elektro,
// kóty přepojené na kopie). Otočení / zrcadlení: zatím jen stěny (s otvory) – K1 otáčí jen stěny.
import type { CommandContext } from '../commands/types.ts';
import { fail } from '../commands/types.ts';
import { copyWallsComposed } from '../commands/wall/copy.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { copySelection } from '../transform/registry.ts';
import type { SelectionIds } from '../transform/types.ts';
import { idsByKind, leafMembers } from './members.ts';
import { isTranslation, placed, wallChain, type Similarity } from './placement.ts';
import type { Group, GroupPlacement } from './types.ts';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const translation = (v: Vec3): Similarity => ({ rotationDeg: 0, mirrored: false, ...v });

/** Členové skupiny (všech úrovní) jako parametry služby přesunu a kopie. */
export function selectionOf(m: Model, ids: readonly Id[]): SelectionIds {
  const k = idsByKind(m, ids);
  return {
    wallIds: k.wall,
    slabIds: k.slab,
    roofIds: k.roof,
    beamIds: k.beam,
    openingIds: k.opening,
    slabOpeningIds: k.slabOpening,
    roomIds: k.room,
    electroIds: k.electro,
    dimensionIds: k.dimension,
    planLevelDimIds: k.levelDim.filter((id) => m.planLevelDims[id]),
  };
}

/** Zkopíruje prvky shodností; vrací model a mapu původní id → id kopie. */
export type GroupContentCopier = (
  model: Model,
  ids: readonly Id[],
  t: Similarity,
  ctx: CommandContext,
) => { model: Model; map: ReadonlyMap<Id, Id> };

export const copyBySimilarity: GroupContentCopier = (model, ids, t, ctx) => {
  if (!ids.length) return { model, map: new Map() };
  if (isTranslation(t)) {
    const r = copySelection(model, selectionOf(model, ids), [{ x: t.x, y: t.y, z: t.z }], ctx);
    return { model: r.model, map: r.maps[0] ?? new Map() };
  }
  const k = idsByKind(model, ids);
  const hosted = k.opening.filter((id) => !k.wall.includes(model.openings[id]?.hostId ?? ''));
  if (k.wall.length + k.opening.length - hosted.length !== ids.length)
    fail('invalid', 'Otočit a zrcadlit jde zatím jen skupinu ze stěn s otvory (ostatní prvky jen posunout)');
  const r = copyWallsComposed(model, k.wall, wallChain(t), ctx);
  return { model: r.model, map: new Map(k.wall.map((id, i) => [id, r.ids[i] as Id])) };
};

/** Všichni členové skupiny (bez id skupin), které služba kopíruje. */
export const copyableMembers = (m: Model, groupId: Id): Id[] => leafMembers(m, groupId);

export const shifted = (p: GroupPlacement, v: Vec3): GroupPlacement => placed(translation(v), p);

/** Nové záznamy skupin pro kopii: členové přes mapu, vnořené skupiny jako nové instance téhož typu. */
export function rebuildMembers(
  m: Model,
  g: Group,
  map: ReadonlyMap<Id, Id>,
  t: Similarity,
  ctx: CommandContext,
  out: Group[],
): Id[] {
  return g.memberIds.flatMap((id) => {
    const nested = m.groups[id];
    if (!nested) return map.has(id) ? [map.get(id) as Id] : [];
    const copy: Group = {
      ...nested,
      id: ctx.newId(),
      placement: placed(t, nested.placement),
      memberIds: rebuildMembers(m, nested, map, t, ctx, out),
    };
    out.push(copy);
    return [copy.id];
  });
}

/**
 * Zkopíruje obsah skupiny shodností: prvky a vnořené skupiny (nové záznamy se stejným typem).
 * Vrací model a členy pro novou instanci (záznam nejvyšší skupiny vytvoří volající).
 */
export function copyGroupContent(
  model: Model,
  groupId: Id,
  t: Similarity,
  ctx: CommandContext,
  copier: GroupContentCopier = copyBySimilarity,
): { model: Model; memberIds: Id[] } {
  const r = copier(model, copyableMembers(model, groupId), t, ctx);
  const groups: Group[] = [];
  const src = model.groups[groupId];
  const memberIds = src ? rebuildMembers(model, src, r.map, t, ctx, groups) : [];
  const out = { ...r.model.groups };
  for (const g of groups) out[g.id] = g;
  return { model: { ...r.model, groups: out }, memberIds };
}
