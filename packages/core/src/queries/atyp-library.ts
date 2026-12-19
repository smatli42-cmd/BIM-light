// Dotazy knihovny Moje atypy (navrh-atyp-nabytek-2 3.13, A5b): položka z atypu nebo sestavy v projektu
// (aplikace a most ji zapíšou do knihovny) a souhrn knihovny ze souboru exportu nebo pole položek.
import { parseAtypLibrary } from '../atyp-library/file.ts';
import { assemblyPackage, atypKindOf, atypPackage } from '../atyp-library/pack.ts';
import { summarizeAtypEntry } from '../atyp-library/summary.ts';
import { ATYP_KIND_NAMES, ATYP_KINDS, ATYP_LIBRARY_FORMAT, type AtypKind } from '../atyp-library/types.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

export const atypLibraryPack = defineQuery<{ id: Id }, unknown>({
  name: 'atypLibrary.pack',
  label: 'Atyp do Moje atypy',
  description:
    'Položka pro knihovnu Moje atypy z atypu (skříň, stůl) nebo sestavy id: kind (cabinet / table / ' +
    'assembly) a balíček package. Atyp jde se spotřebiči v přihrádkách, typy, profily a styly čel, bez ' +
    'pracovní desky; sestava se členy, společnými díly, pracovní deskou na členech a spotřebiči. Aplikace ' +
    'položku uloží (název) a pak zavolá atypLibrary.save. Model nemění.',
  group: 'Nábytek',
  params: S.object({ id: { ...S.id, description: 'id atypu nebo sestavy' } }, ['id']),
  examples: [{ id: 'CABINET_ID' }, { id: 'ASSEMBLY_ID' }],
  run(m, p) {
    const c = m.cabinets[p.id];
    if (c) return { kind: atypKindOf(c), package: atypPackage(m, p.id) };
    if (m.furnitureAssemblies[p.id]) return { kind: 'assembly', package: assemblyPackage(m, p.id) };
    return fail('not-found', `Atyp ani sestava ${p.id} neexistuje`);
  },
});

export const atypLibraryList = defineQuery<{ library: unknown }, unknown>({
  name: 'atypLibrary.list',
  label: 'Moje atypy',
  description:
    'Souhrn knihovny Moje atypy ze souboru exportu, jedné položky nebo pole položek, po záložkách Skříně / ' +
    'Stoly / Sestavy: id, name, version, rozměry size (mm), počet kusů pieces a spotřebiče appliances. ' +
    'broken = poškozené položky s důvodem. Vložení: atypLibrary.place s celou položkou. Model nemění.',
  group: 'Nábytek',
  params: S.object(
    {
      library: {
        oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
        description: 'obsah souboru knihovny Moje atypy, jedna položka nebo pole položek',
      },
    },
    ['library'],
  ),
  examples: [{ library: { format: 'bim-light-moje-atypy', entries: [] } }],
  run(_m, p) {
    const input = Array.isArray(p.library) ? { format: ATYP_LIBRARY_FORMAT, entries: p.library } : p.library;
    const lib = parseAtypLibrary(input);
    const tab = (kind: AtypKind) => ({
      kind,
      name: ATYP_KIND_NAMES[kind],
      entries: lib.entries
        .filter((e) => e.kind === kind)
        .map(summarizeAtypEntry)
        .sort((a, b) => a.name.localeCompare(b.name, 'cs')),
    });
    return { tabs: ATYP_KINDS.map(tab), broken: lib.broken };
  },
});
