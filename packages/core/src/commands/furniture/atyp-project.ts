// Moje atypy uložené v projektu: přidat položky (z prohlížeče, ze souboru), správa (přejmenovat, přesunout,
// duplikovat, smazat, kategorie). Stejná úprava jako v knihovně prohlížeče (atyp-library/manage.ts), jen je
// v modelu a má Zpět. Uložení kusu do projektu je atypLibrary.save.
import { parseAtypLibrary } from '../../atyp-library/file.ts';
import { ATYP_LIBRARY_OPS, manageAtypLibrary, type AtypLibraryOp } from '../../atyp-library/manage.ts';
import {
  ADD_MODES,
  addAtyps,
  projectAtyps,
  withAtyps,
  withCategories,
  type AddMode,
} from '../../atyp-library/project.ts';
import { ATYP_LIBRARY_FORMAT } from '../../atyp-library/types.ts';
import { omitIds } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Nábytek';

export const atypLibraryAdd = defineCommand<{ library: unknown; mode?: AddMode }>({
  name: 'atypLibrary.add',
  label: 'Přidat do projektu',
  description:
    'Přidá do projektu položky Moje atypy (library = obsah souboru knihovny, jedna položka nebo pole položek) ' +
    'i s vlastními kategoriemi. Projekt je pak nese v souboru, v šabloně a do Převzít nastavení. Shodná ' +
    'položka se nezdvojí. mode u stejného názvu nebo id s jiným obsahem: both = nechat obě („Název (2)“, ' +
    'výchozí), replace = položku se stejným id přepsat, skip = nechat tu v projektu.',
  group: GROUP,
  params: S.object(
    {
      library: {
        oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
        description: 'obsah souboru knihovny Moje atypy, jedna položka nebo pole položek',
      },
      mode: S.enumOf(ADD_MODES, 'stejný název nebo id s jiným obsahem'),
    },
    ['library'],
  ),
  examples: [{ library: { format: ATYP_LIBRARY_FORMAT, entries: [] } }],
  run(m, p, ctx) {
    const lib = parseAtypLibrary(
      Array.isArray(p.library) ? { format: ATYP_LIBRARY_FORMAT, entries: p.library } : p.library,
    );
    const r = addAtyps(m, lib.entries, p.mode ?? 'both', ctx.newId);
    const names = [...projectAtyps(m).categories, ...lib.categories];
    return {
      model: withCategories(r.model, names, ctx.newId),
      output: { ids: r.ids, added: r.added, replaced: r.replaced },
      ...(lib.broken.length && { notes: lib.broken }),
    };
  },
});

interface EditParams {
  op: (typeof ATYP_LIBRARY_OPS)[number];
  id?: string;
  name?: string;
  category?: string;
  from?: string;
  savedAt?: string;
}

const NEEDS: Readonly<Record<EditParams['op'], readonly (keyof EditParams)[]>> = {
  rename: ['id', 'name'],
  move: ['id', 'category'],
  duplicate: ['id'],
  delete: ['id'],
  createCategory: ['name'],
  renameCategory: ['from', 'name'],
  deleteCategory: ['name'],
};

export const atypLibraryEdit = defineCommand<EditParams>({
  name: 'atypLibrary.edit',
  label: 'Upravit Moje atypy v projektu',
  description:
    'Úprava Moje atypy uložených v projektu: op rename {id, name}, move {id, category}, duplicate {id} (nová ' +
    'položka „Název (2)“), delete {id}, createCategory {name}, renameCategory {from, name}, deleteCategory ' +
    '{name} (jen prázdná vlastní). Kusy ve výkresu se nemění. Knihovnu v souboru upravuje dotaz atypLibrary.manage.',
  group: GROUP,
  params: S.object(
    {
      op: S.enumOf(ATYP_LIBRARY_OPS, 'úprava'),
      id: { type: 'string', description: 'id položky' },
      name: { type: 'string', description: 'nový název položky nebo kategorie' },
      category: { type: 'string', description: 'cílová kategorie (move)' },
      from: { type: 'string', description: 'kategorie k přejmenování' },
      savedAt: { type: 'string', description: 'čas uložení duplikátu (ISO)' },
    },
    ['op'],
  ),
  examples: [
    { op: 'move', id: 'ITEM_ID', category: 'Kuchyň spodní' },
    { op: 'delete', id: 'ITEM_ID' },
  ],
  run(m, p, ctx) {
    const missing = NEEDS[p.op].find((k) => !p[k]);
    if (missing) fail('invalid-params', `Úprava ${p.op} potřebuje ${missing}`);
    // Položka, která nejde načíst, jde aspoň smazat.
    if (p.op === 'delete' && p.id && m.atypLibrary[p.id])
      return { model: { ...m, atypLibrary: omitIds(m.atypLibrary, [p.id]) } };
    const lib = projectAtyps(m);
    let next;
    try {
      next = manageAtypLibrary(lib, p as AtypLibraryOp, { newId: ctx.newId, now: p.savedAt ?? '' });
    } catch (e) {
      return fail('invalid-params', e instanceof Error ? e.message : String(e));
    }
    const changed = next.entries.filter((e) => !lib.entries.includes(e));
    const model = withCategories(withAtyps(m, changed), next.categories, ctx.newId);
    return { model, ...(p.op === 'duplicate' && { created: changed.map((e) => e.id) }) };
  },
});
