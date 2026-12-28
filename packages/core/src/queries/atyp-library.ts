// Dotazy knihovny Moje atypy (navrh-atyp-nabytek-2 3.13, A5b): položka z atypu nebo sestavy v projektu
// (aplikace a most ji zapíšou do knihovny) a souhrn knihovny ze souboru exportu nebo pole položek.
import { parseAtypLibrary } from '../atyp-library/file.ts';
import { assemblyPackage, atypKindOf, atypPackage } from '../atyp-library/pack.ts';
import { summarizeAtypEntry } from '../atyp-library/summary.ts';
import { libraryCategories } from '../atyp-library/categories.ts';
import { entryObject, libraryObject } from '../atyp-library/file.ts';
import { entryOfItem, projectAtyps } from '../atyp-library/project.ts';
import { ATYP_LIBRARY_OPS, manageAtypLibrary, type AtypLibraryOp } from '../atyp-library/manage.ts';
import { ATYP_LIBRARY_FORMAT } from '../atyp-library/types.ts';
import { S, type JsonSchema } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { createGlobalId, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const atypLibraryPack = defineQuery<{ id: Id }, unknown>({
  name: 'atypLibrary.pack',
  label: 'Atyp do Moje atypy',
  description:
    'Položka pro knihovnu Moje atypy z atypu (skříň, stůl) nebo sestavy id: kind (cabinet / table / ' +
    'assembly) a balíček package. Atyp jde se spotřebiči v přihrádkách, typy, profily a styly čel, bez ' +
    'pracovní desky; sestava se členy, společnými díly, pracovní deskou na členech a spotřebiči. Aplikace ' +
    'položku uloží do prohlížeče; do projektu ji uloží atypLibrary.save. Model nemění.',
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

const LIBRARY_PARAM: JsonSchema = {
  oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
  description: 'obsah souboru knihovny Moje atypy, jedna položka nebo pole položek',
};

const libraryOf = (input: unknown) =>
  parseAtypLibrary(Array.isArray(input) ? { format: ATYP_LIBRARY_FORMAT, entries: input } : input);

/** Moje atypy uložené v projektu. */
function ownLibrary(m: Model) {
  const { entries, categories, broken } = projectAtyps(m);
  return { entries, categories, broken: broken.map((b) => b.error) };
}

export const atypLibraryEntry = defineQuery<{ itemId: string }, unknown>({
  name: 'atypLibrary.entry',
  label: 'Položka Moje atypy',
  description:
    'Celá položka Moje atypy uložená v projektu (obsah souboru .json: název, druh, verze a balíček s kusy, ' +
    'materiály, profily a styly čel) – k uložení do souboru nebo do jiného projektu. Model nemění.',
  group: 'Nábytek',
  params: S.object({ itemId: { type: 'string', description: 'id položky v projektu' } }, ['itemId']),
  examples: [{ itemId: 'ITEM_ID' }],
  run(m, p) {
    const own = m.atypLibrary[p.itemId] ?? fail('not-found', `Položka ${p.itemId} v projektu není`);
    const r = entryOfItem(own);
    return r.ok ? entryObject(r.entry) : fail('invalid', r.error);
  },
});

interface ListParams {
  library?: unknown;
  text?: string;
  category?: string;
  recent?: string[];
}

/** Položky podle hledání, kategorie a naposledy použitých (pořadí jako `recent`). */
export function filterAtypEntries<T extends { id: string; name: string; category: string }>(
  all: readonly T[],
  p: { text?: string | undefined; category?: string | undefined; recent?: readonly string[] | undefined },
): T[] {
  const needle = (p.text ?? '').trim().toLocaleLowerCase('cs');
  const hit = (e: T) =>
    (!needle || `${e.name} ${e.category}`.toLocaleLowerCase('cs').includes(needle)) &&
    (!p.category || e.category === p.category);
  if (p.recent) {
    const byId = new Map(all.map((e) => [e.id, e]));
    return p.recent.map((id) => byId.get(id)).filter((e): e is T => !!e && hit(e));
  }
  return all.filter(hit).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

export const atypLibraryList = defineQuery<ListParams, unknown>({
  name: 'atypLibrary.list',
  label: 'Knihovna nábytku',
  description:
    'Souhrn Moje atypy uložených v projektu, nebo (library) ze souboru exportu či pole položek: categories ' +
    '(název, počet; výchozí Skříně, Stoly, Sestavy, Kuchyň spodní, Kuchyň horní + vlastní) a entries ' +
    '(id, name, kind, category, version, rozměry size v mm, pieces, appliances) podle hledání text, ' +
    'kategorie category a naposledy použitých recent (pole id, v tom pořadí). broken = poškozené položky ' +
    's důvodem. Vložení: atypLibrary.place s itemId, u položky ze souboru s celou položkou. Celou položku projektu dá ' +
    'atypLibrary.entry. Model nemění.',
  group: 'Nábytek',
  params: S.object(
    {
      library: LIBRARY_PARAM,
      text: { type: 'string', description: 'hledání v názvu a kategorii' },
      category: { type: 'string', description: 'jen tato kategorie' },
      recent: { type: 'array', items: { type: 'string' }, description: 'naposledy použité (id)' },
    },
    [],
  ),
  examples: [{}, { library: { format: 'bim-light-moje-atypy', entries: [] } }, { library: [], text: 'dřez' }],
  run(m, p) {
    const lib = p.library === undefined ? ownLibrary(m) : libraryOf(p.library);
    const all = lib.entries.map(summarizeAtypEntry);
    const categories = libraryCategories(lib.categories, all).map((name) => ({
      name,
      count: all.filter((e) => e.category === name).length,
    }));
    return { categories, entries: filterAtypEntries(all, p), broken: lib.broken };
  },
});

interface ManageParams {
  library: unknown;
  op: (typeof ATYP_LIBRARY_OPS)[number];
  id?: string;
  name?: string;
  category?: string;
  from?: string;
}

export const atypLibraryManage = defineQuery<ManageParams, unknown>({
  name: 'atypLibrary.manage',
  label: 'Upravit knihovnu nábytku',
  description:
    'Úprava knihovny nábytku Moje atypy (soubor mimo projekt, proto dotaz: vrací nový obsah souboru ' +
    'knihovny, aplikace ho zapíše): op rename {id, name}, move {id, category}, duplicate {id} (nová ' +
    'položka „Název (2)“), delete {id}, createCategory {name}, renameCategory {from, name}, deleteCategory ' +
    '{name} (jen prázdná vlastní). Chyba = česká hláška, nic se nemění. Model nemění.',
  group: 'Nábytek',
  params: S.object(
    {
      library: LIBRARY_PARAM,
      op: S.enumOf(ATYP_LIBRARY_OPS, 'úprava'),
      id: { type: 'string', description: 'id položky' },
      name: { type: 'string', description: 'nový název položky nebo kategorie' },
      category: { type: 'string', description: 'cílová kategorie (move)' },
      from: { type: 'string', description: 'kategorie k přejmenování' },
    },
    ['library', 'op'],
  ),
  examples: [{ library: [], op: 'createCategory', name: 'Podkroví – vestavby' }],
  run(_m, p) {
    const lib = libraryOf(p.library);
    const op = { ...p, op: p.op } as unknown as AtypLibraryOp;
    try {
      const now = new Date(0).toISOString();
      const next = manageAtypLibrary(lib, op, { newId: () => createGlobalId(), now });
      return libraryObject(next.entries, next.categories);
    } catch (e) {
      return fail('invalid-params', e instanceof Error ? e.message : String(e));
    }
  },
});
