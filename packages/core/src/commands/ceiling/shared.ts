// Společné pro příkazy podhledů: vyhledání, typ z knihovny, výška a její meze.
import { lowerPlaces } from '../../ceiling/check-lower.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import {
  CEILING_LIBRARY,
  ceilingTypeFromLibrary,
  DEFAULT_CEILING_KEY,
  libraryCeilingType,
} from '../../ceiling/library.ts';
import {
  DEFAULT_CEILING_DROP,
  type Ceiling,
  type CeilingHeight,
  type CeilingType,
} from '../../ceiling/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';

export const GROUP = 'Podhledy';

export const TYPE_SCHEMA = {
  type: 'string' as const,
  description: `id typu podhledu v projektu, nebo klíč knihovny (${CEILING_LIBRARY.map((t) => `${t.key} = ${t.mark} ${t.name}`).join(', ')})`,
};

/** Výška podhledu dvěma způsoby zadání; platí ten, který je zadaný, a tak se i uloží. */
export interface HeightInput {
  clearHeight?: number;
  drop?: number;
}
export const HEIGHT_SCHEMA = {
  clearHeight: S.number(
    'světlá výška od čisté podlahy (mm), 2000 až 30 pod nejvyšším místem konstrukce nad podhledem (deska, střecha, vikýř); při změně stropu zůstane stejná',
  ),
  drop: S.number(
    'snížení pod stropem místnosti (deska, jinak úroveň podlaží nad) v mm, 30 až 800; při změně stropu jde podhled s ním',
  ),
};

export const IDS_SCHEMA = {
  type: 'array' as const,
  minItems: 1,
  items: S.id,
  description: 'podhledy (ceiling.list)',
};

export const ceilingOf = (m: Model, id: Id): Ceiling =>
  m.ceilings[id] ?? fail('not-found', `Podhled ${id} neexistuje`);
export const ceilingTypeOf = (m: Model, id: Id): CeilingType =>
  m.ceilingTypes[id] ?? fail('not-found', `Typ podhledu ${id} neexistuje`);

export const putCeilings = (m: Model, list: readonly Ceiling[]): Model => ({
  ...m,
  ceilings: { ...m.ceilings, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});
export const putCeilingType = (m: Model, t: CeilingType): Model => ({
  ...m,
  ceilingTypes: { ...m.ceilingTypes, [t.id]: t },
});

/** Volná značka typu (PO1, PO2…); obsazená se posune na další číslo. */
export function freeCeilingMark(m: Model, wanted: string): string {
  const taken = new Set(Object.values(m.ceilingTypes).map((t) => t.mark));
  if (!taken.has(wanted)) return wanted;
  // Značky knihovny zůstanou volné pro její skladby.
  const lib = new Set(CEILING_LIBRARY.map((t) => t.mark));
  for (let i = 1; ; i++) if (!taken.has(`PO${i}`) && !lib.has(`PO${i}`)) return `PO${i}`;
}

export const freeCeilingTypeName = (m: Model, name: string): string =>
  uniqueName(
    Object.values(m.ceilingTypes).map((t) => t.name),
    name,
  );

/** Typ podle id nebo klíče knihovny; typ z knihovny (a jeho materiály) se do projektu doplní jednou. */
export function ensureCeilingType(
  m: Model,
  ref: string | undefined,
  newId: IdGenerator,
): { model: Model; type: CeilingType } {
  const known = ref ? m.ceilingTypes[ref] : undefined;
  if (known) return { model: m, type: known };
  const key = ref ?? DEFAULT_CEILING_KEY;
  const item =
    libraryCeilingType(key) ?? fail('not-found', `Typ podhledu ${key} není v projektu ani v knihovně`);
  const own = Object.values(m.ceilingTypes).find((t) => t.source?.itemId === key);
  if (own) return { model: m, type: own };
  const ids = new Map<string, Id>();
  let model = m;
  for (const l of item.layers) {
    const r = ensureMaterial(model, l.material, newId);
    model = r.model;
    ids.set(l.material, r.id);
  }
  const made = ceilingTypeFromLibrary(item, (k) => ids.get(k) ?? '', newId);
  const type = {
    ...made,
    mark: freeCeilingMark(model, made.mark),
    name: freeCeilingTypeName(model, made.name),
  };
  return { model: putCeilingType(model, type), type };
}

/** Zadaná výška; bez ní výchozí snížení pod stropem. Obě najednou nejdou (jedna by se tiše zahodila). */
export function heightOf(p: HeightInput): CeilingHeight | null {
  if (p.clearHeight !== undefined && p.drop !== undefined)
    fail('invalid-params', 'Zadej clearHeight, nebo drop, ne obojí');
  if (p.clearHeight !== undefined) return { from: 'floor', value: p.clearHeight };
  return p.drop !== undefined ? { from: 'slab', value: p.drop } : null;
}

export const DEFAULT_HEIGHT: CeilingHeight = { from: 'slab', value: DEFAULT_CEILING_DROP };

/** Poznámky k výsledku: kde je nad podhledem konstrukce níž, než leží. */
export const lowerNotes = (m: Model, ids: readonly Id[]): string[] =>
  ids.flatMap((id) => {
    const s = solvedCeiling(m, id);
    return s ? lowerPlaces(m, s).map((x) => x.text) : [];
  });

/** Zadaná výška znamená vodorovnou část, šikminy pak nejdou až do hřebene. */
export function withoutRidge(c: Ceiling): Ceiling {
  if (!c.attic?.ridge) return c;
  const { ridge: _all, ...attic } = c.attic;
  return { ...c, attic };
}
