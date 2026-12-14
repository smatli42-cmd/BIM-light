// Dotazy vlastní knihovny skříní (docs/STAV-nabytek-knihovna.md): položka ze skříně v projektu (aplikace a most
// ji zapíšou do knihovny) a souhrn knihovny ze souboru nebo seznamu položek. Model nemění.
import { parseCabinetLibrary, summarizeCabinetEntry } from '../cabinet-library/file.ts';
import { cabinetPackage } from '../cabinet-library/place.ts';
import { NO_SET_NAME } from '../cabinet-library/types.ts';
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

export const cabinetLibraryPack = defineQuery<{ cabinetId: Id }, unknown>({
  name: 'cabinetLibrary.pack',
  label: 'Skříň do knihovny',
  description:
    'Balíček skříně cabinetId pro vlastní knihovnu skříní (mimo projekt): skříň se vším (korpus, sokl, ' +
    'přihrádky, čela, kování, materiály rolí) a spotřebiče v přihrádkách s jejich typy; bez pracovní desky. ' +
    'Aplikace ho uloží jako položku (název, sada) a pak zavolá cabinetLibrary.save. Model nemění.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  examples: [{ cabinetId: 'CABINET_ID' }],
  run: (m, p) => cabinetPackage(m, p.cabinetId),
});

export const cabinetLibraryList = defineQuery<{ library: unknown }, unknown>({
  name: 'cabinetLibrary.list',
  label: 'Knihovna skříní',
  description:
    'Souhrn vlastní knihovny skříní ze souboru exportu (.bimskrine), jedné položky (.bimskr) nebo pole ' +
    'položek: sady (set) a v nich položky – id, name, version, rozměry size (mm), výška nad podlahou ' +
    'elevation a spotřebiče appliances. broken = poškozené položky s důvodem. Vložení: cabinetLibrary.place ' +
    's celou položkou. Model nemění.',
  group: 'Nábytek',
  params: S.object(
    {
      library: {
        oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
        description: 'obsah souboru knihovny skříní, jedna položka nebo pole položek',
      },
    },
    ['library'],
  ),
  examples: [{ library: { format: 'bim-light-knihovna-skrini', entries: [] } }],
  run(_m, p) {
    const lib = parseCabinetLibrary(p.library);
    const sets = new Map<string, ReturnType<typeof summarizeCabinetEntry>[]>();
    for (const e of lib.entries) {
      const s = summarizeCabinetEntry(e);
      const key = s.set || NO_SET_NAME;
      sets.set(key, [...(sets.get(key) ?? []), s]);
    }
    const order = [...sets.keys()].sort((a, b) => a.localeCompare(b, 'cs'));
    return { sets: order.map((set) => ({ set, entries: sets.get(set) })), broken: lib.broken };
  },
});
