// Přenos změny do propojené instance nahradí její prvky novými (RD-33). Co na nich viselo a do skupiny nepatří
// – zásuvka na stěně, střešní okno, strop a stěna připojené ke střeše nebo desce skupiny, základ pod stěnou,
// vikýř, povrchy místnosti – přejde na nástupce na stejném místě obsahu. Kóty, značky a zábradlí zanikají
// s hláškou (follow-notes.ts, zachování čeká na rozhodnutí 08-2); předměty a popisky řeší relinkMounts / Pieces.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import type { WallConnection } from '../relation/types.ts';
import { putRelations } from '../model/update.ts';
import { followDormers } from '../dormer/follow.ts';
import { followElectro } from '../electro/follow.ts';
import { followRoofFrames } from '../roof-frame/follow.ts';
import { followRoofWindows } from '../roof-window/follow.ts';
import { followSlabs } from '../slab/link.ts';
import { mappedIds } from '../transform/relink-copies.ts';
import { allConnections } from '../wall/queries.ts';
import { contentIds } from './content.ts';
import { ownedByStairs } from './stairs.ts';

const HOSTED: readonly RecordPart[] = [
  'elements',
  'openings',
  'slabOpenings',
  'electroElements',
  'rooms',
  'stairs',
  'footings',
  'ceilings',
  'beamBoxes',
  'roofFrames',
  'dormers',
  'worktops',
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

const pathOf = (m: Model, id: Id): string => {
  const w = m.elements[id];
  return w?.category === 'wall' ? JSON.stringify([w.path, w.side]) : '';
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

/** Stěna, střecha nebo trám – podle jejich staré polohy se počítá posun toho, co na nich visí. */
const isHost = (m: Model, id: Id): boolean => {
  const el = m.elements[id];
  return !!el && el.category !== 'slab';
};

/**
 * `prev` = model těsně před přenosem do instance `targetId`, `m` = po něm, `map` = starý prvek nebo otvor cíle
 * → jeho nástupce. Prvek bez nástupce (ze skupiny zmizel) si svůj zbytek řeší navázané přepočty jako po smazání.
 */
export function keepHosted(
  prev: Model,
  m: Model,
  targetId: Id,
  map: ReadonlyMap<Id, Id>,
  newId: IdGenerator,
): Model {
  const own = new Set(contentIds(prev, targetId));
  for (const id of ownedByStairs(prev, new Set([...own].filter((x) => prev.stairs[x])))) own.add(id);
  const now: Partial<Record<RecordPart, Records>> = {};
  const was: Partial<Record<RecordPart, Records>> = {};
  for (const part of HOSTED) {
    const all = Object.values(prev[part] as Records).map((rec) => [rec, mappedIds(rec, map)] as const);
    const kept = all.flatMap(([a, b]) => (a !== b && !own.has(a.id) ? [[b.id, b] as const] : []));
    if (kept.length) now[part] = { ...(m[part] as Records), ...Object.fromEntries(kept) };
    // Prvek skupiny na stěně nebo střeše skupiny už má polohu ze zdroje – podruhé se posouvat nesmí.
    const base = all.filter(([a]) => !own.has(a.id) || isHost(prev, a.id));
    if (all.some(([a, b]) => a !== b)) was[part] = Object.fromEntries(base.map(([, b]) => [b.id, b]));
  }
  const held = keptRelations(prev, { ...m, ...(now as Partial<Model>) }, map);
  // Stěna nebo střecha se přenosem mohla změnit: vikýř, krov, zásuvka, hrana stropu a okno jdou za ní.
  const base = { ...prev, ...(was as Partial<Model>) };
  const roofed = followRoofWindows(base, followDormers(base, held, newId));
  return followRoofFrames(base, followElectro(base, followSlabs(base, roofed)), newId);
}
