// Vlastní knihovna skříní v aplikaci (docs/STAV-nabytek-knihovna.md): jedna pro celý program (mimo projekt).
// Položky se načtou celé do paměti – nástroj Skříň potřebuje rozměry a položku hned při pohybu myši. Uložení
// = dotaz jádra cabinetLibrary.pack + úložiště + příkaz cabinetLibrary.save (odkaz); vložení a aktualizace
// = příkazy cabinetLibrary.place / update s položkou (jeden krok Zpět).
import {
  cabinetLibraryFileName,
  entryObject,
  type CabinetEntry,
  type CabinetLibraryStore,
  type ClipPackage,
  type Id,
  type StoredCabinetEntry,
} from '@bim-light/core';
import {
  browserCabinetLibrary,
  openCabinetLibraryFile,
  saveCabinetLibraryFile,
} from '../platform/cabinet-library-platform.ts';
import type { Session } from './session.ts';

export interface CabinetLibraryState {
  readonly loaded: boolean;
  /** Položky (čitelné hlavičky) a poškozené soubory podle sady a názvu. */
  readonly rows: readonly StoredCabinetEntry[];
  /** Načtené položky podle id. */
  readonly entries: ReadonlyMap<string, CabinetEntry>;
  /** Položky, které nejdou načíst (id → důvod). */
  readonly failed: ReadonlyMap<string, string>;
}

let store: CabinetLibraryStore = browserCabinetLibrary;
let state: CabinetLibraryState = { loaded: false, rows: [], entries: new Map(), failed: new Map() };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Jiné úložiště (testy). */
export function useCabinetLibraryStore(next: CabinetLibraryStore) {
  store = next;
  state = { loaded: false, rows: [], entries: new Map(), failed: new Map() };
  loading = null;
}

export const cabinetLibraryState = () => state;

export function onCabinetLibrary(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function load(): Promise<void> {
  const rows = await store.list().catch(() => []);
  const entries = new Map<string, CabinetEntry>();
  const failed = new Map<string, string>();
  for (const r of rows) {
    if (r.broken !== undefined) continue;
    const e = await store.read(r.id).catch((x: unknown) => ({ ok: false as const, error: why(x) }));
    if (e.ok) entries.set(r.id, e.entry);
    else failed.set(r.id, e.error);
  }
  state = { loaded: true, rows, entries, failed };
  listeners.forEach((fn) => fn());
}

/** Načte knihovnu znovu (po uložení, správě, při otevření nástroje). */
export function refreshCabinetLibrary(): Promise<void> {
  loading = load().finally(() => (loading = null));
  return loading;
}

/** Načte knihovnu, pokud ještě není. */
export function ensureCabinetLibrary(): Promise<void> {
  if (state.loaded) return Promise.resolve();
  return loading ?? refreshCabinetLibrary();
}

/** Položka podle id pro příkaz (obsah souboru .bimskr). */
export function entryParam(id: string): Record<string, unknown> | null {
  const e = state.entries.get(id);
  return e ? entryObject(e) : null;
}

/** Položka se stejným názvem ve stejné sadě (uložit znovu = nová verze, Rozhodl Code 4). */
export function sameEntry(name: string, set: string): CabinetEntry | undefined {
  return [...state.entries.values()].find((e) => e.name === name.trim() && e.set === set.trim());
}

/** Uloží skříň do knihovny (nová položka, nebo nová verze `replaceId`); vrací položku, null = chyba. */
export async function saveCabinetToLibrary(
  s: Session,
  cabinetId: Id,
  o: { name: string; set: string; replaceId?: string | undefined },
): Promise<CabinetEntry | null> {
  const q = s.editor.query('cabinetLibrary.pack', { cabinetId });
  if (!q.ok) return (s.toast(q.error.message, 'bad'), null);
  try {
    const pkg = JSON.parse(JSON.stringify(q.data)) as ClipPackage;
    const e = await store.save(pkg, {
      name: o.name,
      set: o.set,
      ...(o.replaceId && { replaceId: o.replaceId }),
    });
    await refreshCabinetLibrary();
    if (s.model.cabinets[cabinetId])
      s.run('cabinetLibrary.save', { cabinetId, itemId: e.id, name: e.name, version: e.version });
    s.toast(`Skříň uložena do knihovny: „${e.name}“ (${e.set || 'bez sady'}, verze ${e.version}).`, 'ok');
    return e;
  } catch (e) {
    s.toast(`Skříň se nepodařilo uložit do knihovny: ${why(e)}`, 'bad');
    return null;
  }
}

/** Aktualizovat z knihovny: nová verze položky, na kterou skříň odkazuje (jeden krok Zpět). */
export function updateCabinetFromLibrary(s: Session, cabinetId: Id): boolean {
  const c = s.model.cabinets[cabinetId];
  const entry = c?.library ? entryParam(c.library.itemId) : null;
  if (!c || !entry) return (s.toast('Skříň v knihovně už není.', 'bad'), false);
  const r = s.run('cabinetLibrary.update', { cabinetId, entry });
  if (r.ok) s.toast(`Skříň aktualizována z knihovny (verze ${String(entry['version'])}).`, 'ok');
  return r.ok;
}

export async function renameLibraryEntry(s: Session, id: string, name: string, set?: string) {
  await store.rename(id, name, set).catch((e: unknown) => s.toast(why(e), 'bad'));
  await refreshCabinetLibrary();
}

export async function removeLibraryEntry(s: Session, id: string, label: string) {
  const ask = `Smazat skříň „${label}“ z knihovny? Skříně vložené do projektů zůstanou (jsou to kopie).`;
  if (!window.confirm(ask)) return;
  await store.remove(id).catch((e: unknown) => s.toast(why(e), 'bad'));
  await refreshCabinetLibrary();
  s.toast(`Skříň „${label}“ smazána z knihovny.`);
}

/** Export celé knihovny (set undefined) nebo sady do souboru .bimskrine. */
export async function exportCabinetLibrary(s: Session, set?: string) {
  try {
    const text = await store.exportText(set);
    const name = await saveCabinetLibraryFile(cabinetLibraryFileName(set ?? 'Moje skříně'), text);
    if (name) s.toast(`Knihovna skříní uložena do souboru: ${name}`, 'ok');
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo uložit do souboru: ${why(e)}`, 'bad');
  }
}

/** Import knihovny ze souboru; poškozené položky se jen ohlásí. */
export async function importCabinetLibrary(s: Session) {
  try {
    const text = await openCabinetLibraryFile();
    if (text === null) return;
    const r = await store.importText(text);
    await refreshCabinetLibrary();
    const parts = [
      r.added.length ? `přidáno ${r.added.length}` : '',
      r.updated.length ? `aktualizováno ${r.updated.length}` : '',
    ].filter(Boolean);
    s.toast(`Knihovna skříní nahrána: ${parts.join(', ') || 'nic nového'}.`, 'ok');
    for (const x of [...r.skipped, ...r.broken]) s.toast(x, 'bad');
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo nahrát: ${why(e)}`, 'bad');
  }
}
