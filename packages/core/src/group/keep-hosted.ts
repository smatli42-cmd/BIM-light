// Přenos změny do propojené instance nahradí její prvky novými (RD-33). Co na nich viselo a do skupiny nepatří
// – zásuvka na stěně, střešní okno, strop a stěna připojené ke střeše nebo desce skupiny, základ pod stěnou,
// vikýř, povrchy místnosti – přejde na nástupce na stejném místě obsahu. Kóty, značky a zábradlí zanikají
// s hláškou (follow-notes.ts, zachování čeká na rozhodnutí 08-2); předměty a popisky řeší relinkMounts / Pieces.
import { coveringsForCopies } from '../covering/face-keys.ts';
import type { Id } from '../ids/index.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { WallConnection } from '../relation/types.ts';
import { putRelations } from '../model/update.ts';
import { followElectro } from '../electro/follow.ts';
import { followRoofWindows } from '../roof-window/follow.ts';
import { followSlabs } from '../slab/link.ts';
import { mappedIds } from '../transform/relink-copies.ts';
import { allConnections } from '../wall/queries.ts';
import { contentIds } from './content.ts';
import { leafMembers } from './members.ts';
import { ownedByStairs } from './stairs.ts';

const HOSTED: readonly RecordPart[] = [
  'elements',
  'openings',
  'slabOpenings',
  'electroElements',
  'rooms',
  'stairs',
  'footings',
  'roofFrames',
  'dormers',
];

type Rec = { readonly id: Id };
type Records = Readonly<Record<Id, Rec>>;

const openingsOf = (m: Model, wallId: Id): Id[] =>
  Object.values(m.openings)
    .filter((o) => o.hostId === wallId)
    .map((o) => o.id);

/**
 * Mapa doplněná o otvory stěn: starý otvor cíle → otvor nástupce. Otvory cíle mají stejné pořadí jako zdroj
 * před příkazem (`before`), nové stejné jako zdroj teď (`m`). `pairs` = [zdroj, starý, nový] prvek.
 */
export function withOpenings(
  before: Model,
  prev: Model,
  m: Model,
  pairs: readonly (readonly [Id, Id, Id])[],
): Map<Id, Id> {
  const map = new Map<Id, Id>(pairs.map(([, old, to]) => [old, to]));
  for (const [source, old, to] of pairs) {
    if (m.elements[to]?.category !== 'wall') continue;
    const [was, now, fresh] = [openingsOf(before, source), openingsOf(m, source), openingsOf(m, to)];
    openingsOf(prev, old).forEach((id, i) => {
      const next = fresh[now.indexOf(was[i] ?? '')];
      if (next) map.set(id, next);
    });
  }
  return map;
}

/** Záznam s odkazy na nástupce; null = na nahrazené prvky neodkazuje. */
function rehosted(rec: Rec, part: RecordPart, map: ReadonlyMap<Id, Id>): Rec | null {
  const next = mappedIds(rec, map);
  const coverings = part === 'rooms' ? (rec as Room).coverings : undefined;
  if (!coverings) return next === rec ? null : next;
  const c = coveringsForCopies(coverings, map);
  const same = next === rec && JSON.stringify(c) === JSON.stringify(coverings);
  return same ? null : ({ ...next, coverings: c } as Rec);
}

const pathOf = (m: Model, id: Id): string => {
  const w = m.elements[id];
  return w?.category === 'wall' ? JSON.stringify([w.path, w.side, w.typeId]) : '';
};

/**
 * Napojení stěny mimo skupinu na stěnu cíle, která po přenosu stojí stejně, zůstane (jinak ho určí dotyk);
 * základ pod stěnou nebo deskou patří nástupci.
 */
function keptRelations(prev: Model, m: Model, map: ReadonlyMap<Id, Id>): Model {
  const key = (r: WallConnection) =>
    [r.relating, r.related]
      .map((s) => `${s.wallId}:${s.at}`)
      .sort()
      .join('|');
  const have = new Set(allConnections(m).map(key));
  const joints = allConnections(prev).flatMap((r) => {
    const ends = [r.relating.wallId, r.related.wallId];
    if (m.relations[r.id] || ends.every((id) => map.has(id)) || !ends.some((id) => map.has(id))) return [];
    const stands = ends.every((id) => pathOf(prev, id) && pathOf(prev, id) === pathOf(m, map.get(id) ?? id));
    const next = mappedIds(r, map);
    return stands && !have.has(key(next)) ? [next] : [];
  });
  const footed = Object.values(m.relations).flatMap((r) => {
    const next = r.kind === 'foundation' ? mappedIds(r, map) : r;
    return next === r ? [] : [next];
  });
  const add = [...joints, ...footed];
  return add.length ? putRelations(m, add) : m;
}

/** Záznamy části s id i odkazy nástupců: před přenosem, jako by nástupci v modelu už byli. */
function renamed(rec: Rec, part: RecordPart, map: ReadonlyMap<Id, Id>): Rec {
  return rehosted(rec, part, map) ?? rec;
}

/**
 * `prev` = model těsně před přenosem do instance `targetId`, `m` = po něm, `map` = starý prvek nebo otvor cíle
 * → jeho nástupce. Prvek bez nástupce (ze skupiny zmizel) si svůj zbytek řeší navázané přepočty jako po smazání.
 */
export function keepHosted(prev: Model, m: Model, targetId: Id, map: ReadonlyMap<Id, Id>): Model {
  const own = new Set(contentIds(prev, targetId).filter((id) => !prev.electroElements[id] || map.has(id)));
  for (const id of leafMembers(prev, targetId)) own.add(id);
  for (const id of ownedByStairs(prev, new Set([...own].filter((x) => prev.stairs[x])))) own.add(id);
  const now: Partial<Record<RecordPart, Records>> = {};
  const was: Partial<Record<RecordPart, Records>> = {};
  for (const part of HOSTED) {
    const all = Object.values(prev[part] as Records).map((rec) => [rec, renamed(rec, part, map)] as const);
    const kept = all.flatMap(([a, b]) => (a !== b && !own.has(a.id) ? [[b.id, b] as const] : []));
    if (kept.length) now[part] = { ...(m[part] as Records), ...Object.fromEntries(kept) };
    if (all.some(([a, b]) => a !== b)) was[part] = Object.fromEntries(all.map(([, b]) => [b.id, b]));
  }
  const held = keptRelations(prev, { ...m, ...(now as Partial<Model>) }, map);
  // Stěna nebo střecha se přenosem mohla posunout: zásuvka, hrana stropu a okno jdou za ní jako za originálem.
  const base = { ...prev, ...(was as Partial<Model>) };
  return followElectro(base, followSlabs(base, followRoofWindows(base, held)));
}
