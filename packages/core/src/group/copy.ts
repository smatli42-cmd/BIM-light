// Kopie obsahu skupiny shodností (posun, otočení, zrcadlení) přes službu přesunu a kopie K1.
// Všechny druhy prvků (stěny s otvory, desky, střechy, trámy, místnosti, elektro, kóty přepojené na kopie);
// posun přes posunovače, otočení / zrcadlení přes tvarovače (transform/shape-registry.ts).
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { copySelectionBy } from '../transform/shape-registry.ts';
import type { SelectionIds } from '../transform/types.ts';
import { selectionByKind } from '../rules/items.ts';
import { leafMembers } from './members.ts';
import { placed, type Similarity } from './placement.ts';
import type { Group, GroupPlacement } from './types.ts';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const translation = (v: Vec3): Similarity => ({ rotationDeg: 0, mirrored: false, ...v });

/** Členové skupiny (všech úrovní) jako parametry služby přesunu a kopie; klíče výběru říká registr druhů. */
export const selectionOf = (m: Model, ids: readonly Id[]): SelectionIds => selectionByKind(m, ids);

/** Zkopíruje prvky shodností; vrací model a mapu původní id → id kopie. */
export type GroupContentCopier = (
  model: Model,
  ids: readonly Id[],
  t: Similarity,
  ctx: CommandContext,
) => { model: Model; map: ReadonlyMap<Id, Id> };

export const copyBySimilarity: GroupContentCopier = (model, ids, t, ctx) => {
  if (!ids.length) return { model, map: new Map() };
  const r = copySelectionBy(model, selectionOf(model, ids), [t], ctx);
  return { model: r.model, map: r.maps[0] ?? new Map() };
};

/** Všichni členové skupiny (bez id skupin), které služba kopíruje. */
export const copyableMembers = (m: Model, groupId: Id): Id[] => leafMembers(m, groupId);

export const shifted = (p: GroupPlacement, v: Vec3): GroupPlacement => placed(translation(v), p);

/**
 * Mapa kopie doplněná o sestavy ve skupině (S2): sestava → kopie, kterou při kopii všech jejích kusů založil
 * copyAssemblies (pozná se podle kopie prvního člena).
 */
export function withAssemblyCopies(
  before: Model,
  after: Model,
  map: ReadonlyMap<Id, Id>,
): ReadonlyMap<Id, Id> {
  const copies = Object.values(after.furnitureAssemblies ?? {});
  if (!copies.length) return map;
  const byFirst = new Map(copies.map((a) => [a.memberIds[0], a.id]));
  const out = new Map(map);
  for (const a of Object.values(before.furnitureAssemblies ?? {})) {
    const first = a.memberIds[0];
    const to = first === undefined ? undefined : map.get(first);
    const id = to === undefined ? undefined : byFirst.get(to);
    if (id && id !== a.id) out.set(a.id, id);
  }
  return out;
}

/** Záznam skupiny pro kopii: vyloučené prvky jsou kopie vyloučených (RD-35), ne prvky originálu. */
export function withCopiedExcluded(g: Group, map: ReadonlyMap<Id, Id>): Group {
  const { excluded, ...rest } = g;
  const copies = (excluded ?? []).flatMap((id) => map.get(id) ?? []);
  return copies.length ? { ...rest, excluded: copies } : rest;
}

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
      ...withCopiedExcluded(nested, map),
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
): { model: Model; memberIds: Id[]; map: ReadonlyMap<Id, Id> } {
  const r = copier(model, copyableMembers(model, groupId), t, ctx);
  const groups: Group[] = [];
  const src = model.groups[groupId];
  const map = withAssemblyCopies(model, r.model, r.map);
  const memberIds = src ? rebuildMembers(model, src, map, t, ctx, groups) : [];
  const out = { ...r.model.groups };
  for (const g of groups) out[g.id] = g;
  return { model: { ...r.model, groups: out }, memberIds, map };
}
