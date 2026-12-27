// Knihovna Moje atypy v aplikaci (A5b; navrh-atyp-nabytek-2 3.13): jedna pro celý program (mimo projekt).
// Položky se načtou celé do paměti – nástroj vkládání potřebuje obrys hned při pohybu myši. Uložení = dotaz
// jádra atypLibrary.pack + úložiště + příkaz atypLibrary.save (odkaz); vložení a aktualizace = příkazy
// atypLibrary.place / update s položkou (jeden krok Zpět).
import {
  atypLibraryFileName,
  atypEntryObject,
  type AtypEntry,
  type AtypKind,
  type AtypLibraryOp,
  type AtypLibraryStore,
  type ClipPackage,
  type Id,
  type ImportPick,
  type ImportRow,
  type StoredAtypEntry,
} from '@bim-light/core';
import {
  browserAtypLibrary,
  openAtypLibraryFile,
  saveAtypLibraryFile,
} from '../platform/atyp-library-platform.ts';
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

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Jiné úložiště (testy). */
export function useAtypLibraryStore(next: AtypLibraryStore) {
  store = next;
  state = EMPTY;
  loading = null;
}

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

/** Položka podle id pro příkaz (obsah souboru .json). */
export function entryParam(id: string): Record<string, unknown> | null {
  const e = state.entries.get(id);
  return e ? (JSON.parse(JSON.stringify(atypEntryObject(e))) as Record<string, unknown>) : null;
}

/** Položka se stejným názvem a druhem (uložit znovu = nová verze, A5b 5). */
export function sameAtypEntry(name: string, kind: AtypKind): AtypEntry | undefined {
  return [...state.entries.values()].find((e) => e.name === name.trim() && e.kind === kind);
}

/** Druh a balíček atypu nebo sestavy (dotaz atypLibrary.pack); null = chyba ohlášená v hlášce. */
export function packForLibrary(s: Session, id: Id): { kind: AtypKind; pkg: ClipPackage } | null {
  const q = s.editor.query('atypLibrary.pack', { id });
  if (!q.ok) return (s.toast(q.error.message, 'bad'), null);
  const d = JSON.parse(JSON.stringify(q.data)) as { kind: AtypKind; package: ClipPackage };
  return { kind: d.kind, pkg: d.package };
}

/** Uloží atyp nebo sestavu do knihovny (nová položka, nebo nová verze `replaceId`); null = chyba. */
export async function saveToAtypLibrary(
  s: Session,
  id: Id,
  o: { name: string; replaceId?: string | undefined; category?: string; mode?: 'version' | 'new' },
): Promise<AtypEntry | null> {
  const p = packForLibrary(s, id);
  if (!p) return null;
  try {
    const e = await store.save(p.pkg, {
      name: o.name,
      kind: p.kind,
      ...(o.replaceId && { replaceId: o.replaceId }),
      ...(o.category && { category: o.category }),
      ...(o.mode && { mode: o.mode }),
    });
    await refreshAtypLibrary();
    s.run('atypLibrary.save', { id, itemId: e.id, name: e.name, version: e.version });
    s.toast(`Uloženo do Moje atypy: „${e.name}“ (verze ${e.version}).`, 'ok');
    return e;
  } catch (e) {
    s.toast(`Uložení do Moje atypy se nepodařilo: ${why(e)}`, 'bad');
    return null;
  }
}

/** Aktualizovat z knihovny: verze položky, na kterou atyp nebo sestava odkazuje (jeden krok Zpět). */
export function updateFromAtypLibrary(s: Session, id: Id, itemId: string): boolean {
  const entry = entryParam(itemId);
  if (!entry) return (s.toast('Položka v Moje atypy už není.', 'bad'), false);
  const r = s.run('atypLibrary.update', { id, entry });
  if (r.ok) s.toast(`Aktualizováno z Moje atypy (verze ${String(entry['version'])}).`, 'ok');
  return r.ok;
}

export async function renameAtypEntry(s: Session, id: string, name: string) {
  await store.rename(id, name).catch((e: unknown) => s.toast(why(e), 'bad'));
  await refreshAtypLibrary();
}

export async function removeAtypEntry(s: Session, idOrFile: string, label: string) {
  const ask = `Smazat „${label}“ z Moje atypy? Kusy vložené do projektů zůstanou (jsou to kopie).`;
  if (!window.confirm(ask)) return;
  await store.remove(idOrFile).catch((e: unknown) => s.toast(why(e), 'bad'));
  await refreshAtypLibrary();
  s.toast(`„${label}“ smazáno z Moje atypy.`);
}

/** Export celé knihovny (nebo jedné položky `id`) do souboru .json. */
export async function exportAtypLibrary(s: Session, id?: string) {
  try {
    const text = await store.exportText(id);
    const label = (id && state.entries.get(id)?.name) || 'Moje atypy';
    const name = await saveAtypLibraryFile(atypLibraryFileName(label), text);
    if (name) s.toast(`Uloženo do souboru: ${name}`, 'ok');
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo uložit do souboru: ${why(e)}`, 'bad');
  }
}

/** Import ze souboru, krok 1: přečte soubor a vrátí plán (řádky se stavem a výchozí volbou); null = zrušeno. */
export async function planAtypImport(s: Session): Promise<{ text: string; rows: ImportRow[] } | null> {
  try {
    const text = await openAtypLibraryFile();
    if (text === null) return null;
    const plan = await store.importPlan(text);
    for (const x of plan.broken) s.toast(x, 'bad');
    if (!plan.rows.length) return (s.toast('V souboru není žádná položka knihovny.', 'bad'), null);
    return { text, rows: plan.rows };
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo nahrát: ${why(e)}`, 'bad');
    return null;
  }
}

/** Import ze souboru, krok 2: podle voleb Nahradit / Ponechat obě / Přeskočit (maketa bod 6). */
export async function importAtypLibrary(s: Session, text: string, picks: Record<string, ImportPick>) {
  try {
    const r = await store.importText(text, picks);
    await refreshAtypLibrary();
    const parts = [
      r.added.length ? `přidáno ${r.added.length}` : '',
      r.updated.length ? `nahrazeno ${r.updated.length}` : '',
      r.skipped.length ? `přeskočeno ${r.skipped.length}` : '',
      r.kept.length ? `poškozené soubory odložené vedle ${r.kept.length}` : '',
    ].filter(Boolean);
    s.toast(`Import do knihovny: ${parts.join(', ') || 'nic nového'}.`, 'ok');
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo nahrát: ${why(e)}`, 'bad');
  }
}

/** Správa knihovny (přejmenovat, přesunout, duplikovat, smazat, kategorie); ok = povedlo se (chybu ohlásí), entry = nová položka duplikátu. */
export async function manageAtyp(
  s: Session,
  op: AtypLibraryOp,
): Promise<{ ok: boolean; entry: AtypEntry | null }> {
  try {
    const e = await store.manage(op);
    await refreshAtypLibrary();
    return { ok: true, entry: e ?? null };
  } catch (e) {
    s.toast(why(e), 'bad');
    return { ok: false, entry: null };
  }
}

/** Položka čekající na vložení kliknutím (nástroj atyp). */
let placing: string | null = null;
export const atypPlacing = (): AtypEntry | null => (placing ? (state.entries.get(placing) ?? null) : null);

/** Klik na položku v Moje atypy: zapne nástroj vkládání (obrys pod kurzorem, mezerník otočí). */
export function startAtypPlacing(s: Session, itemId: string) {
  placing = itemId;
  s.setTool('atyp');
}
