// Uložit do Moje atypy: položka vznikne nebo dostane novou verzi v projektu (nese ji soubor, šablona i Převzít
// nastavení) a kus na ni dostane odkaz. Aplikace tutéž položku zapíše i do prohlížeče.
import { defaultCategory, freeName } from '../../atyp-library/categories.ts';
import { withContentHash } from '../../atyp-library/content-hash.ts';
import { assemblyPackage, atypKindOf, atypPackage } from '../../atyp-library/pack.ts';
import { libraryLink } from '../../atyp-library/place-atyp.ts';
import {
  entryOfItem,
  projectAtyps,
  setAside,
  withAtyps,
  withCategories,
} from '../../atyp-library/project.ts';
import type { AtypEntry } from '../../atyp-library/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface SaveParams {
  id: Id;
  itemId?: string;
  name?: string;
  version?: number;
  category?: string;
  savedAt?: string;
  linkOnly?: boolean;
  keepOld?: boolean;
}

/** Odkaz na položku knihovny a otisk obsahu na atypu nebo sestavě. */
function linked(model: Model, id: Id, item: Pick<AtypEntry, 'id' | 'name' | 'version'>): Model {
  const library = libraryLink(item);
  const cab = model.cabinets[id];
  if (cab)
    return withContentHash({ ...model, cabinets: { ...model.cabinets, [id]: { ...cab, library } } }, id);
  const old = model.furnitureAssemblies[id];
  if (!old) return fail('not-found', `Atyp ani sestava ${id} neexistuje`);
  const furnitureAssemblies = { ...model.furnitureAssemblies, [id]: { ...old, library } };
  return withContentHash({ ...model, furnitureAssemblies }, id);
}

/** Nová nebo přepsaná položka projektu z kusu ve výkresu. */
function newEntry(m: Model, p: SaveParams, itemId: string): AtypEntry {
  const own = m.atypLibrary[itemId];
  const c = m.cabinets[p.id];
  const kind = c ? atypKindOf(c) : 'assembly';
  if (own && own.kind !== kind)
    fail('invalid-params', `Položka „${own.name}“ je jiného druhu než prvek ${p.id}`);
  const name = p.name?.trim() || own?.name || (c ?? m.furnitureAssemblies[p.id])?.name.trim();
  if (!name) return fail('invalid-params', 'name: položka musí mít název');
  const others = Object.values(m.atypLibrary).flatMap((r) => (r.id === itemId ? [] : [r.name]));
  return {
    id: itemId,
    name: freeName(others, name),
    kind,
    category: p.category?.trim() || own?.category || defaultCategory(kind),
    version: Math.round(p.version ?? (own ? own.version + 1 : 1)),
    savedAt: p.savedAt ?? '',
    package: c ? atypPackage(m, p.id) : assemblyPackage(m, p.id),
  };
}

export const atypLibrarySave = defineCommand<SaveParams>({
  name: 'atypLibrary.save',
  label: 'Uložit do Moje atypy',
  description:
    'Uloží atyp (skříň, stůl) nebo sestavu id do Moje atypy v projektu (nese je soubor, šablona i Převzít ' +
    'nastavení) i s materiály, profily a styly čel a zapíše na kus odkaz na položku. Bez itemId vznikne nová ' +
    'položka, s itemId položky projektu její nová verze. Název obsazený jinou položkou dostane číslo. Info ' +
    'box pak ukáže „Z knihovny: název (verze N)“. linkOnly = jen odkaz na položku mimo projekt (itemId, ' +
    'name, version). keepOld = dosavadní podobu položky nechá vedle jako „… (2)“. Tělo se nemění. Vrací itemId, name a version.',
  group: 'Nábytek',
  params: S.object(
    {
      id: { ...S.id, description: 'id atypu (skříně, stolu) nebo sestavy' },
      itemId: { type: 'string', description: 'id položky; chybí = nová položka' },
      name: { type: 'string', description: 'název položky; chybí = dosavadní, nebo název kusu' },
      version: S.number('verze položky (1, 2…); chybí = o 1 vyšší', { minimum: 1 }),
      category: { type: 'string', description: 'kategorie; chybí = dosavadní, nebo podle druhu' },
      savedAt: { type: 'string', description: 'čas uložení (ISO)' },
      keepOld: { type: 'boolean', description: 'dosavadní obsah položky itemId nechat jako další položku' },
      linkOnly: { type: 'boolean', description: 'jen odkaz, obsah se do projektu neuloží' },
    },
    ['id'],
  ),
  examples: [
    { id: 'CABINET_ID', name: 'Kuchyň Vzor' },
    { id: 'CABINET_ID', itemId: 'ITEM_ID' },
  ],
  run(model, p, ctx) {
    if (!model.cabinets[p.id] && !model.furnitureAssemblies[p.id])
      fail('not-found', `Atyp ani sestava ${p.id} neexistuje`);
    if (p.itemId?.trim() === '' || p.name?.trim() === '')
      fail('invalid-params', 'itemId a name nesmí být prázdné');
    if (p.linkOnly) {
      if (!p.itemId || !p.name || !p.version)
        return fail('invalid-params', 'linkOnly potřebuje itemId, name a version');
      const item = { id: p.itemId, name: p.name.trim(), version: Math.round(p.version) };
      return { model: linked(model, p.id, item) };
    }
    const e = newEntry(model, p, p.itemId ?? ctx.newId());
    const names = [...projectAtyps(model).categories, e.category];
    const own = model.atypLibrary[e.id];
    const old = p.keepOld && own ? entryOfItem(own) : null;
    if (old && !old.ok) return fail('invalid-params', `Položku „${own?.name}“ nejde načíst: ${old.error}`);
    const next = withAtyps(model, [e]);
    const m = withCategories(old ? setAside(next, old.entry, ctx.newId) : next, names, ctx.newId);
    return { model: linked(m, p.id, e), output: { itemId: e.id, name: e.name, version: e.version } };
  },
});
