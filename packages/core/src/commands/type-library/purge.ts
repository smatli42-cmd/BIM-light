// Příkazy „Vyčistit nepoužité typy“ desek a střech (jako wallType.purgeUnused; Revit Purge). Jeden typ v projektu
// vždy zůstane, aby bylo čím kreslit.
import { roofTypeUsage } from '../../roof/queries.ts';
import { slabTypeUsage } from '../../slab/queries.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { keptTypes } from './kept.ts';

export const slabTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'slabType.purgeUnused',
  label: 'Vyčistit nepoužité typy desek',
  description:
    'Smaže typy desek, které nepoužívá žádná deska (jako Purge v Revitu); skladby zůstanou. Jeden typ v projektu ' +
    'vždy zůstane.',
  group: 'Typ desky',
  params: S.object({}, []),
  run: (m) => ({ model: { ...m, slabTypes: keptTypes(m.slabTypes, (id) => slabTypeUsage(m, id) > 0) } }),
});

export const roofTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'roofType.purgeUnused',
  label: 'Vyčistit nepoužité typy střech',
  description:
    'Smaže typy střech, které nepoužívá žádná střecha ani typ vikýře (jako Purge v Revitu); skladby zůstanou. ' +
    'Jeden typ v projektu vždy zůstane.',
  group: 'Typ střechy',
  params: S.object({}, []),
  run: (m) => ({ model: { ...m, roofTypes: keptTypes(m.roofTypes, (id) => roofTypeUsage(m, id) > 0) } }),
});
