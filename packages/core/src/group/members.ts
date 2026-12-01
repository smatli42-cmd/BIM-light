// Členové skupin: druh člena podle id, index „prvek → skupina“, rozbalení vnořených skupin.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Group } from './types.ts';

/** Druh člena skupiny (každý druh je jinde v modelu). */
export type MemberKind =
  | 'wall'
  | 'slab'
  | 'roof'
  | 'beam'
  | 'stair'
  | 'opening'
  | 'slabOpening'
  | 'room'
  | 'dimension'
  | 'levelDim'
  | 'electro'
  | 'group';

export const MEMBER_KINDS: readonly MemberKind[] = [
  'wall',
  'slab',
  'roof',
  'beam',
  'stair',
  'opening',
  'slabOpening',
  'room',
  'dimension',
  'levelDim',
  'electro',
  'group',
];

export function memberKind(m: Model, id: Id): MemberKind | null {
  const el = m.elements[id];
  if (el) return el.category;
  if (m.groups[id]) return 'group';
  if (m.stairs?.[id]) return 'stair';
  if (m.openings[id]) return 'opening';
  if (m.slabOpenings[id]) return 'slabOpening';
  if (m.rooms[id]) return 'room';
  if (m.dimensions[id]) return 'dimension';
  if (m.electroElements[id]) return 'electro';
  const ld = m.levelDims[id] ?? m.planLevelDims[id] ?? m.sectionDims[id] ?? m.compositionTags[id];
  return ld ? 'levelDim' : null;
}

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

/** Skupina, ve které je prvek přímo (otvor ve stěně patří skupině své stěny). */
export function groupOf(m: Model, id: Id): Id | null {
  const p = parents(m);
  const direct = p.get(id);
  if (direct) return direct;
  const host = m.openings[id]?.hostId;
  return host ? (p.get(host) ?? null) : null;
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

/** Všichni členové skupiny včetně členů vnořených skupin (bez id skupin samotných). */
export function leafMembers(m: Model, groupId: Id): Id[] {
  const out: Id[] = [];
  const walk = (gid: Id, seen: Set<Id>) => {
    const g = m.groups[gid];
    if (!g || seen.has(gid)) return;
    seen.add(gid);
    for (const id of g.memberIds) {
      if (m.groups[id]) walk(id, seen);
      else out.push(id);
    }
  };
  walk(groupId, new Set());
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
