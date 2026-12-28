// Knihovna Moje atypy v aplikaci: co je v prohlížeči (všechny projekty na tomto počítači) a co nese otevřený projekt,
// v jednom seznamu. Položky prohlížeče se načtou celé do paměti – nástroj vkládání potřebuje obrys hned při pohybu
// myši. Prohlížeč se odtud jen čte; zapisuje atyp-library.ts.
import {
  atypEntryObject,
  atypRow,
  libraryRows,
  projectAtyps,
  type AtypEntry,
  type AtypLibraryStore,
  type LibraryRow,
  type StoredAtypEntry,
} from '@bim-light/core';
import { browserAtypLibrary } from '../platform/atyp-library-platform.ts';
import type { Session } from './session.ts';

export interface AtypLibraryState {
  readonly loaded: boolean;
  /** Řádky seznamu (čitelné hlavičky i poškozené soubory s důvodem). */
  readonly rows: readonly StoredAtypEntry[];
  /** Načtené položky podle id. */
  readonly entries: ReadonlyMap<string, AtypEntry>;
  /** Položky, které nejdou načíst (id → důvod). */
  readonly failed: ReadonlyMap<string, string>;
  /** Vlastní kategorie (A5b-1). */
  readonly categories: readonly string[];
}

const EMPTY: AtypLibraryState = {
  loaded: false,
  rows: [],
  entries: new Map(),
  failed: new Map(),
  categories: [],
};
let store: AtypLibraryStore = browserAtypLibrary;
let state: AtypLibraryState = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Jiné úložiště (testy). */
export function useAtypLibraryStore(next: AtypLibraryStore) {
  store = next;
  state = EMPTY;
  loading = null;
}

export const atypStore = () => store;

/** Jen prohlížeč; seznam i s projektem dá `atypLibraryOf`. */
export const atypLibraryState = () => state;

export function onAtypLibrary(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function load(): Promise<void> {
  const rows = await store.list().catch(() => []);
  const entries = new Map<string, AtypEntry>();
  const failed = new Map<string, string>();
  for (const r of rows) {
    if (r.broken !== undefined) continue;
    const e = await store.read(r.id).catch((x: unknown) => ({ ok: false as const, error: why(x) }));
    if (e.ok) entries.set(r.id, e.entry);
    else failed.set(r.id, e.error);
  }
  const categories = await store.categories().catch(() => []);
  state = { loaded: true, rows, entries, failed, categories };
  listeners.forEach((fn) => fn());
}

/** Načte knihovnu znovu (po uložení, správě, při otevření nabídky). */
export function refreshAtypLibrary(): Promise<void> {
  loading = load().finally(() => (loading = null));
  return loading;
}

/** Načte knihovnu, pokud ještě není. */
export function ensureAtypLibrary(): Promise<void> {
  if (state.loaded) return Promise.resolve();
  return loading ?? refreshAtypLibrary();
}

/** Sjednocený seznam; `entries` mají v `id` klíč řádku. */
export interface AtypLibraryView extends AtypLibraryState {
  readonly list: readonly LibraryRow[];
}

const views = new WeakMap<Session, { from: readonly unknown[]; view: AtypLibraryView }>();

function viewOf(s: Session): AtypLibraryView {
  const own = projectAtyps(s.model);
  const list = libraryRows([...state.entries.values()], own.entries);
  const entries = new Map(
    list.map((r) => [r.key, r.key === r.entry.id ? r.entry : { ...r.entry, id: r.key }]),
  );
  const failed = new Map([...state.failed, ...own.broken.map((b) => [b.id, b.error] as const)]);
  const categories = [...new Set([...state.categories, ...own.categories])];
  return { ...state, list, entries, failed, categories };
}

/** Moje atypy prohlížeče i projektu dohromady, stejné jen jednou. */
export function atypLibraryOf(s: Session): AtypLibraryView {
  const from = [state, s.model.atypLibrary, s.model.atypCategories];
  const known = views.get(s);
  if (known && known.from.every((x, i) => x === from[i])) return known.view;
  const view = viewOf(s);
  views.set(s, { from, view });
  return view;
}

/** Řádek podle klíče nebo podle odkazu kopie ve výkresu. */
export const libraryRow = (s: Session, id: string): LibraryRow | undefined =>
  atypRow(atypLibraryOf(s).list, id);

/** Položka podle klíče nebo odkazu kopie. */
export const libraryEntry = (s: Session, id: string): AtypEntry | undefined => {
  const row = libraryRow(s, id);
  return row && atypLibraryOf(s).entries.get(row.key);
};

/** Položka pro příkaz (obsah souboru .json). */
export function entryParam(s: Session, id: string): Record<string, unknown> | null {
  const e = libraryRow(s, id)?.entry;
  return e ? (JSON.parse(JSON.stringify(atypEntryObject(e))) as Record<string, unknown>) : null;
}
