// Změna, kterou příkaz udělal v jedné instanci skupiny (08-4): záznamy před příkazem a po něm. Umí se z modelu
// vyjmout (instance je zase jako před příkazem) – znovu ji provede in-turn.ts, až na ni přijde řada.
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { RECORD_PARTS, type RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { mappedIds } from '../transform/relink-copies.ts';
import { contentIds } from './content.ts';
import { groupAssemblies, leafMembers, nestedGroups } from './members.ts';
import { ownedByStairs } from './stairs.ts';
import type { Group } from './types.ts';

export type Rec = { readonly id: Id } & Readonly<Record<string, unknown>>;
export type Records = Readonly<Record<Id, Rec>>;
export const recordsOf = (m: Model, part: RecordPart) => m[part] as unknown as Records;

export interface Edit {
  readonly part: RecordPart;
  readonly id: Id;
  readonly was: Rec | undefined;
  readonly now: Rec | undefined;
}

export interface Delta {
  readonly group: Id;
  readonly edits: readonly Edit[];
  readonly was: Group;
  readonly now: Group;
}

export const PARTS = RECORD_PARTS.filter((p) => p !== 'groups' && p !== 'groupTypes');
export const json = (x: unknown) => JSON.stringify(x) ?? '';

export function refuse(m: Model, g: Group): never {
  const name = m.groupTypes[g.typeId]?.name ?? '';
  fail(
    'invalid',
    `Skupina „${name}“: příkaz mění dvě propojené instance různě a změny si odporují. Uprav je postupně.`,
  );
}

/** Obsah instance i s tím, co patří jejím schodištím. */
export function wholeContent(m: Model, groupId: Id): Set<Id> {
  const ids = new Set(contentIds(m, groupId));
  for (const id of ownedByStairs(m, new Set([...ids].filter((x) => m.stairs[x])))) ids.add(id);
  return ids;
}

/** Odkazuje záznam na některé z id? */
export const refersTo = (rec: unknown, ids: ReadonlySet<Id>): boolean =>
  ids.size > 0 && mappedIds(rec, new Map([...ids].map((id) => [id, `${id}*`]))) !== rec;

/** Vnořené skupiny a sestavy v instanci. */
const innerSets = (m: Model, g: Id) => [...nestedGroups(m, g), ...groupAssemblies(m, g)];

/** Kdo do vnořených skupin a sestav patří: přeskupení se postupně provést neumí, ostatní jejich údaje ano. */
const structure = (m: Model, g: Id) =>
  json(innerSets(m, g).map((id) => [id, (m.groups[id] ?? m.furnitureAssemblies[id])?.memberIds]));

/** Co příkaz změnil v instanci: její obsah, napojení jejích stěn a věci zavěšené na jejích nových prvcích. */
export function deltaOf(before: Model, raw: Model, g: Group): Delta {
  const [was, now] = [before.groups[g.id], raw.groups[g.id]];
  if (!was || !now || structure(before, g.id) !== structure(raw, g.id)) refuse(before, g);
  const old = wholeContent(before, g.id);
  const sets = new Set(innerSets(before, g.id));
  const ids = new Set([...old, ...wholeContent(raw, g.id), ...sets]);
  const added = new Set([...ids].filter((id) => !old.has(id) && !sets.has(id)));
  const mine = (part: RecordPart, id: Id, a: unknown, b: unknown) =>
    ids.has(id) || (part === 'relations' ? refersTo(a, ids) || refersTo(b, ids) : refersTo(b, added));
  const edits = [...PARTS, 'groups' as const].flatMap((part): Edit[] => {
    const [a, b] = [recordsOf(before, part), recordsOf(raw, part)];
    if (a === b) return [];
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((id) =>
      a[id] !== b[id] && (part === 'groups' ? sets.has(id) : mine(part, id, a[id], b[id]))
        ? [{ part, id, was: a[id], now: b[id] }]
        : [],
    );
  });
  return { group: g.id, edits, was, now };
}

/** Model po příkazu bez změn instancí `deltas`. */
export function withoutDeltas(before: Model, raw: Model, deltas: readonly Delta[]): Model {
  let m = raw;
  for (const d of deltas) {
    m = { ...m, groups: { ...m.groups, [d.group]: d.was } };
    for (const e of d.edits) {
      const { [e.id]: _, ...rest } = recordsOf(m, e.part);
      m = { ...m, [e.part]: e.was ? { ...rest, [e.id]: e.was } : rest };
    }
  }
  // Vrácený prvek nesmí zůstat viset na něčem, co příkaz mimo instanci smazal (napojení se prostě vynechá).
  const gone = new Set(
    PARTS.flatMap((part) => Object.keys(recordsOf(before, part)).filter((id) => !recordsOf(m, part)[id])),
  );
  for (const d of deltas)
    for (const e of d.edits) {
      if (!e.was || !refersTo(e.was, gone)) continue;
      if (e.part !== 'relations') refuse(before, d.was);
      const { [e.id]: _, ...relations } = m.relations;
      m = { ...m, relations };
    }
  return m;
}

/**
 * Místa obsahu instance: prvek → pozice společná všem instancím typu (pořadí členů; otvor podle své stěny,
 * zábradlí podle pořadí).
 */
export function slotsOf(m: Model, groupId: Id): Map<Id, string> {
  const out = new Map<Id, string>();
  leafMembers(m, groupId).forEach((id, i) => out.set(id, String(i)));
  innerSets(m, groupId).forEach((id, i) => out.set(id, `sestava/${i}`));
  const count = new Map<string, number>();
  for (const id of wholeContent(m, groupId)) {
    if (out.has(id)) continue;
    const host = `${out.get(m.openings[id]?.hostId ?? '') ?? (m.railings[id] ? 'zábradlí' : 'schodiště')}/`;
    const n = count.get(host) ?? 0;
    count.set(host, n + 1);
    out.set(id, `${host}${n}`);
  }
  return out;
}
