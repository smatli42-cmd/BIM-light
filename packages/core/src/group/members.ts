// Členové skupin: druh člena podle id, index „prvek → skupina“, rozbalení vnořených skupin a sestav
// (S2, navrh-skupina-sestava 3.5: člen skupiny smí být celá sestava – její kusy, společné díly a desky).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import type { MemberKind } from '../rules/kind-types.ts';
import type { Group } from './types.ts';

export type { MemberKind } from '../rules/kind-types.ts';

/** Druhy členů skupin; které druhy prvků pod ně patří, říká registr (sloupec `groupMember`). */
export const MEMBER_KINDS: readonly MemberKind[] = [
  'wall',
  'slab',
  'roof',
  'beam',
  'stair',
  'railing',
  'cabinet',
  'worktop',
  'item',
  'opening',
  'slabOpening',
  'room',
  'dimension',
  'levelDim',
  'electro',
  'group',
];

/** Druh člena podle id; null = prvek neexistuje, nebo členem skupiny být nemůže (2D kresba, řez…). */
export function memberKind(m: Model, id: Id): MemberKind | null {
  const it = itemOf(m, id);
  return it ? rulesFor(it.kind).groupMember : null;
}

/** Kusy sestavy jako obsah skupiny: členové, společné díly a desky, jejichž skříňky jsou všechny členy. */
export function assemblyContent(m: Model, assemblyId: Id): Id[] {
  const a = m.furnitureAssemblies?.[assemblyId];
  if (!a) return [];
  const set = new Set(a.memberIds);
  const shared = Object.values(m.cabinets ?? {}).filter((c) => c.shared?.assemblyId === a.id);
  const worktops = Object.values(m.worktops ?? {}).filter(
    (w) => w.cabinetIds.length > 0 && w.cabinetIds.every((id) => set.has(id)),
  );
  return [...a.memberIds, ...shared.map((c) => c.id), ...worktops.map((w) => w.id)];
}

/** Id člena skupiny rozbalené na prvky (sestava → její kusy, jiné id samo). */
export const expandMember = (m: Model, id: Id): Id[] =>
  m.furnitureAssemblies?.[id] ? assemblyContent(m, id) : [id];

/** Smí id stát v `memberIds` skupiny (prvek, skupina, nebo sestava – S2)? */
export const isMemberId = (m: Model, id: Id): boolean =>
  memberKind(m, id) !== null || !!m.furnitureAssemblies?.[id];

const index = new WeakMap<Model['groups'], ReadonlyMap<Id, Id>>();

/** Index člen → přímá skupina (počítá se jednou pro každý stav seznamu skupin). */
function parents(m: Model): ReadonlyMap<Id, Id> {
  const hit = index.get(m.groups);
  if (hit) return hit;
  const map = new Map<Id, Id>();
  for (const g of Object.values(m.groups)) for (const id of g.memberIds) map.set(id, g.id);
  index.set(m.groups, map);
  return map;
}

type PieceIndex = {
  a: Model['furnitureAssemblies'];
  c: Model['cabinets'];
  w: Model['worktops'];
  map: Map<Id, Id>;
};
const pieces = new WeakMap<Model['groups'], PieceIndex>();

/** Index kus → sestava ve skupině (jen sestavy, které jsou členem některé skupiny). */
function assemblyPieces(m: Model): ReadonlyMap<Id, Id> {
  const hit = pieces.get(m.groups);
  if (hit && hit.a === m.furnitureAssemblies && hit.c === m.cabinets && hit.w === m.worktops) return hit.map;
  const map = new Map<Id, Id>();
  for (const id of parents(m).keys())
    if (m.furnitureAssemblies?.[id]) for (const x of assemblyContent(m, id)) map.set(x, id);
  pieces.set(m.groups, { a: m.furnitureAssemblies, c: m.cabinets, w: m.worktops, map });
  return map;
}

/** Sestava ve skupině, do které kus patří (člen, společný díl, deska), nebo null. */
export const groupedAssemblyOf = (m: Model, id: Id): Id | null => assemblyPieces(m).get(id) ?? null;

/** Skupina, ve které je prvek přímo (otvor ve stěně patří skupině své stěny, kus sestavy skupině sestavy). */
export function groupOf(m: Model, id: Id): Id | null {
  const p = parents(m);
  const direct = p.get(id);
  if (direct) return direct;
  const host = m.openings[id]?.hostId;
  if (host) return p.get(host) ?? null;
  const a = groupedAssemblyOf(m, id);
  return a ? (p.get(a) ?? null) : null;
}

/** Nejvyšší skupina nad prvkem (klik na prvek vybere ji), nebo null. */
export function topGroupOf(m: Model, id: Id): Id | null {
  let g = groupOf(m, id);
  const seen = new Set<Id>();
  while (g && !seen.has(g)) {
    seen.add(g);
    const up = parents(m).get(g);
    if (!up) return g;
    g = up;
  }
  return g;
}

/** Všichni členové skupiny včetně členů vnořených skupin a kusů sestav (bez id skupin a sestav samotných). */
export function leafMembers(m: Model, groupId: Id): Id[] {
  const out = new Set<Id>();
  const walk = (gid: Id, seen: Set<Id>) => {
    const g = m.groups[gid];
    if (!g || seen.has(gid)) return;
    seen.add(gid);
    for (const id of g.memberIds) {
      if (m.groups[id]) walk(id, seen);
      else for (const x of expandMember(m, id)) out.add(x);
    }
  };
  walk(groupId, new Set());
  return [...out];
}

/** Sestavy (všech úrovní) ve skupině, v pořadí členů. */
export function groupAssemblies(m: Model, groupId: Id): Id[] {
  const out: Id[] = [];
  for (const id of m.groups[groupId]?.memberIds ?? []) {
    if (m.groups[id]) out.push(...groupAssemblies(m, id));
    else if (m.furnitureAssemblies?.[id]) out.push(id);
  }
  return out;
}

/** Vnořené skupiny (všech úrovní) pod skupinou. */
export function nestedGroups(m: Model, groupId: Id): Id[] {
  const out: Id[] = [];
  const walk = (gid: Id) => {
    for (const id of m.groups[gid]?.memberIds ?? []) {
      if (!m.groups[id] || out.includes(id)) continue;
      out.push(id);
      walk(id);
    }
  };
  walk(groupId);
  return out;
}

/** Instance téhož typu (propojené skupiny), v pořadí vzniku. */
export const instancesOf = (m: Model, typeId: Id): Group[] =>
  Object.values(m.groups).filter((g) => g.typeId === typeId);

/** Rozdělí id podle druhu (parametry příkazů selection.*). */
export function idsByKind(m: Model, ids: readonly Id[]): Record<MemberKind, Id[]> {
  const out = Object.fromEntries(MEMBER_KINDS.map((k) => [k, [] as Id[]])) as Record<MemberKind, Id[]>;
  for (const id of ids) {
    const k = memberKind(m, id);
    if (k) out[k].push(id);
  }
  return out;
}
