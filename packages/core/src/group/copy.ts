// Kopie obsahu skupiny o vektor (fáze A: jen posun přes stávající příkaz Kopie s polem).
// Vazba pro službu přesunu / kopie z K1: `GroupContentCopier` je jedno místo, kam se služba zapojí
// (pak přibude otočení a zrcadlení umístění). Kopírují se prvky (stěny i s otvory, desky, střechy,
// trámy) a vnořené skupiny; kóty, místnosti a samostatné otvory zůstanou jen v originálu.
import type { CommandContext } from '../commands/types.ts';
import { selectionCopyArray } from '../commands/edit/copy-array.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { idsByKind, leafMembers } from './members.ts';
import type { Group, GroupPlacement } from './types.ts';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Zkopíruje prvky o vektor; vrací model a mapu původní id → id kopie. */
export type GroupContentCopier = (
  model: Model,
  elementIds: readonly Id[],
  vector: Vec3,
  ctx: CommandContext,
) => { model: Model; map: ReadonlyMap<Id, Id> };

/** Výchozí kopírka: Kopie s polem (1 kopie) – pořadí kopií odpovídá pořadí stěny, desky, střechy, trámy. */
export const copyByVector: GroupContentCopier = (model, elementIds, vector, ctx) => {
  const k = idsByKind(model, elementIds);
  const order = [...k.wall, ...k.slab, ...k.roof, ...k.beam];
  if (!order.length) return { model, map: new Map() };
  const r = selectionCopyArray.run(
    model,
    { wallIds: k.wall, slabIds: k.slab, roofIds: k.roof, beamIds: k.beam, vector, count: 1 },
    ctx,
  );
  const map = new Map<Id, Id>();
  order.forEach((id, i) => {
    const c = r.created?.[i];
    if (c) map.set(id, c);
  });
  return { model: r.model, map };
};

const ELEMENT_KINDS = new Set(['wall', 'slab', 'roof', 'beam']);

/** Prvky (ne kóty, místnosti…) mezi všemi členy skupiny. */
export const copyableMembers = (m: Model, groupId: Id): Id[] =>
  leafMembers(m, groupId).filter((id) => ELEMENT_KINDS.has(m.elements[id]?.category ?? ''));

export const shifted = (p: GroupPlacement, v: Vec3): GroupPlacement => ({
  ...p,
  x: p.x + v.x,
  y: p.y + v.y,
  z: p.z + v.z,
});

/**
 * Zkopíruje obsah skupiny o vektor: prvky a vnořené skupiny (nové záznamy se stejným typem).
 * Vrací model a členy pro novou instanci (záznam nejvyšší skupiny vytvoří volající).
 */
export function copyGroupContent(
  model: Model,
  groupId: Id,
  vector: Vec3,
  ctx: CommandContext,
  copier: GroupContentCopier = copyByVector,
): { model: Model; memberIds: Id[] } {
  const r = copier(model, copyableMembers(model, groupId), vector, ctx);
  const groups: Group[] = [];
  const rebuild = (g: Group): Id[] =>
    g.memberIds.flatMap((id) => {
      const nested = model.groups[id];
      if (!nested) return r.map.has(id) ? [r.map.get(id) as Id] : [];
      const copy: Group = {
        ...nested,
        id: ctx.newId(),
        placement: shifted(nested.placement, vector),
        memberIds: rebuild(nested),
      };
      groups.push(copy);
      return [copy.id];
    });
  const src = model.groups[groupId];
  const memberIds = src ? rebuild(src) : [];
  const out = { ...r.model.groups };
  for (const g of groups) out[g.id] = g;
  return { model: { ...r.model, groups: out }, memberIds };
}
