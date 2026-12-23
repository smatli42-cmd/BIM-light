// Správa knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 5, A5b-1): přejmenovat, přesunout do
// kategorie, duplikovat, smazat, nová / přejmenovaná / smazaná kategorie. Čisté funkce nad položkami – stejné
// volá úložiště aplikace i dotaz atypLibrary.manage (AI pracuje se souborem knihovny, základy 6, 15).
import { freeName, isDefaultCategory, libraryCategories } from './categories.ts';
import type { AtypEntry } from './types.ts';

export interface AtypLibraryData {
  readonly entries: readonly AtypEntry[];
  /** Vlastní kategorie (i prázdné). */
  readonly categories: readonly string[];
}

export type AtypLibraryOp =
  | { readonly op: 'rename'; readonly id: string; readonly name: string }
  | { readonly op: 'move'; readonly id: string; readonly category: string }
  | { readonly op: 'duplicate'; readonly id: string }
  | { readonly op: 'delete'; readonly id: string }
  | { readonly op: 'createCategory'; readonly name: string }
  | { readonly op: 'renameCategory'; readonly from: string; readonly name: string }
  | { readonly op: 'deleteCategory'; readonly name: string };

export const ATYP_LIBRARY_OPS = [
  'rename',
  'move',
  'duplicate',
  'delete',
  'createCategory',
  'renameCategory',
  'deleteCategory',
] as const;

function need(lib: AtypLibraryData, id: string): AtypEntry {
  const e = lib.entries.find((x) => x.id === id);
  if (!e) throw new Error(`Položka ${id} v knihovně není`);
  return e;
}

const named = (s: string, what: string) => {
  if (!s.trim()) throw new Error(`${what} nesmí být prázdný`);
  return s.trim();
};

const replace = (lib: AtypLibraryData, e: AtypEntry): AtypLibraryData => ({
  ...lib,
  entries: lib.entries.map((x) => (x.id === e.id ? e : x)),
});

/** Kopie položky pod volným názvem „… (2)“, verze 1 (nová položka, maketa bod 5 Duplikovat). */
export function duplicateEntry(lib: AtypLibraryData, id: string, newId: string, now: string): AtypEntry {
  const e = need(lib, id);
  const name = freeName(
    lib.entries.map((x) => x.name),
    e.name,
  );
  return { ...e, id: newId, name, version: 1, savedAt: now };
}

function categoryOps(lib: AtypLibraryData, op: AtypLibraryOp): AtypLibraryData | null {
  const custom = lib.categories;
  if (op.op === 'createCategory') {
    const name = named(op.name, 'Název kategorie');
    if (libraryCategories(custom, lib.entries).includes(name)) throw new Error(`Kategorie „${name}“ už je`);
    return { ...lib, categories: [...custom, name] };
  }
  if (op.op === 'renameCategory') {
    const name = named(op.name, 'Název kategorie');
    if (isDefaultCategory(op.from)) throw new Error('Výchozí kategorie nejde přejmenovat');
    if (name !== op.from && libraryCategories(custom, lib.entries).includes(name))
      throw new Error(`Kategorie „${name}“ už je`);
    return {
      categories: custom.map((c) => (c === op.from ? name : c)),
      entries: lib.entries.map((e) => (e.category === op.from ? { ...e, category: name } : e)),
    };
  }
  if (op.op === 'deleteCategory') {
    if (isDefaultCategory(op.name)) throw new Error('Výchozí kategorie nejde smazat');
    if (lib.entries.some((e) => e.category === op.name))
      throw new Error(`Kategorie „${op.name}“ není prázdná – nejdřív z ní kusy přesuň`);
    return { ...lib, categories: custom.filter((c) => c !== op.name) };
  }
  return null;
}

/** Provede jednu úpravu knihovny; chyba = výjimka s českým důvodem, knihovna se nemění. */
export function manageAtypLibrary(
  lib: AtypLibraryData,
  op: AtypLibraryOp,
  ids: { newId: () => string; now: string },
): AtypLibraryData {
  const cat = categoryOps(lib, op);
  if (cat) return cat;
  switch (op.op) {
    case 'rename':
      return replace(lib, { ...need(lib, op.id), name: named(op.name, 'Název') });
    case 'move': {
      const category = named(op.category, 'Název kategorie');
      const categories = libraryCategories(lib.categories).includes(category)
        ? lib.categories
        : [...lib.categories, category];
      return { ...replace(lib, { ...need(lib, op.id), category }), categories };
    }
    case 'duplicate':
      return { ...lib, entries: [...lib.entries, duplicateEntry(lib, op.id, ids.newId(), ids.now)] };
    case 'delete':
      need(lib, op.id);
      return { ...lib, entries: lib.entries.filter((e) => e.id !== op.id) };
    default:
      throw new Error('Neznámá úprava knihovny');
  }
}
