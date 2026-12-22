// Příkazy „Vyčistit nepoužité typy“ desek a střech (jako wallType.purgeUnused; Revit Purge). Jeden typ v projektu
// vždy zůstane, aby bylo čím kreslit.
import type { Id } from '../../ids/index.ts';
import { roofTypeUsage } from '../../roof/queries.ts';
import { slabTypeUsage } from '../../slab/queries.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Typy bez použití; kdyby neměl zůstat žádný, první se nechá. */
function kept<T>(types: Readonly<Record<Id, T>>, usage: (id: Id) => number): Record<Id, T> {
  const used = Object.entries(types).filter(([id]) => usage(id) > 0);
  const rest = used.length ? used : Object.entries(types).slice(0, 1);
  if (rest.length === Object.keys(types).length) fail('invalid', 'Žádný nepoužitý typ ke smazání');
  return Object.fromEntries(rest);
}

export const slabTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'slabType.purgeUnused',
  label: 'Vyčistit nepoužité typy desek',
  description:
    'Smaže typy desek, které nepoužívá žádná deska (jako Purge v Revitu); skladby zůstanou. Jeden typ v projektu ' +
    'vždy zůstane.',
  group: 'Typ desky',
  params: S.object({}, []),
  run: (m) => ({ model: { ...m, slabTypes: kept(m.slabTypes, (id) => slabTypeUsage(m, id)) } }),
});

export const roofTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'roofType.purgeUnused',
  label: 'Vyčistit nepoužité typy střech',
  description:
    'Smaže typy střech, které nepoužívá žádná střecha ani typ vikýře (jako Purge v Revitu); skladby zůstanou. ' +
    'Jeden typ v projektu vždy zůstane.',
  group: 'Typ střechy',
  params: S.object({}, []),
  run: (m) => ({ model: { ...m, roofTypes: kept(m.roofTypes, (id) => roofTypeUsage(m, id)) } }),
});
