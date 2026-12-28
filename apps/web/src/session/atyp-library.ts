// Zápisy do Moje atypy (A5b; pokyn uživatele 2026-12-28): nová a upravená položka se uloží do prohlížeče i do
// projektu, takže ji má každý projekt na tomto počítači a zároveň ji nese soubor a šablona. Projekt mění
// příkazy atypLibrary.save / add / edit (Zpět vrací jen projekt). Totéž id s jiným obsahem na druhém místě se
// nepřepisuje, zůstanou obě.
import {
  ATYP_LIBRARY_FORMAT,
  atypEntryObject,
  atypLibraryFileName,
  createGlobalId,
  defaultCategory,
  duplicateEntry,
  freeName,
  manageAtypLibrary,
  serializeAtypLibrary,
  type AtypEntry,
  type AtypKind,
  type AtypLibraryOp,
  type ClipPackage,
  type Id,
  type ImportPick,
  type ImportRow,
  type LibraryRow,
} from '@bim-light/core';
import { openAtypLibraryFile, saveAtypLibraryFile } from '../platform/atyp-library-platform.ts';
import {
  atypLibraryOf,
  atypLibraryState,
  atypStore,
  libraryRow,
  libraryEntry,
  refreshAtypLibrary,
  why,
} from './atyp-library-state.ts';
import type { Session } from './session.ts';

export * from './atyp-library-state.ts';

/** Je id ve druhém místě volné? Jinak tam leží jiný obsah a nepřepisuje se. */
const free = {
  browser: (r: LibraryRow) => !atypLibraryState().entries.has(r.entry.id),
  project: (s: Session, r: LibraryRow) => !s.model.atypLibrary[r.entry.id],
};

function addToProject(s: Session, entries: readonly AtypEntry[], mode: 'both' | 'replace'): boolean {
  if (!entries.length) return true;
  const categories = entries.map((e) => e.category);
  const library = { format: ATYP_LIBRARY_FORMAT, categories, entries: entries.map(atypEntryObject) };
  return s.run('atypLibrary.add', { library, mode }).ok;
}

/** Položka se stejným názvem a druhem (uložit znovu = nová verze, A5b 5); ze dvou podob ta s vyšší verzí. */
export function sameAtypEntry(s: Session, name: string, kind: AtypKind): AtypEntry | undefined {
  return [...atypLibraryOf(s).entries.values()]
    .filter((e) => e.name === name.trim() && e.kind === kind)
    .sort((a, b) => b.version - a.version)[0];
}

/** Druh a balíček atypu nebo sestavy (dotaz atypLibrary.pack); null = chyba ohlášená v hlášce. */
export function packForLibrary(s: Session, id: Id): { kind: AtypKind; pkg: ClipPackage } | null {
  const q = s.editor.query('atypLibrary.pack', { id });
  if (!q.ok) return (s.toast(q.error.message, 'bad'), null);
  const d = JSON.parse(JSON.stringify(q.data)) as { kind: AtypKind; package: ClipPackage };
  return { kind: d.kind, pkg: d.package };
}

export interface SaveAtyp {
  readonly name: string;
  readonly replaceId?: string | undefined;
  readonly category?: string;
  readonly mode?: 'version' | 'new';
}

/** Hlavička ukládané položky: nová, nebo nová verze řádku `row` (číslo nad všemi jejími podobami). */
function headOf(s: Session, o: SaveAtyp, kind: AtypKind, row: LibraryRow | undefined) {
  const { list } = atypLibraryOf(s);
  const name = o.name.trim();
  if (!name) throw new Error('Atyp v knihovně musí mít název');
  const ids = row ? [row.entry.id, row.projectId ?? row.entry.id] : [];
  const versions = ids.flatMap((id) => [
    atypLibraryState().entries.get(id)?.version ?? 0,
    s.model.atypLibrary[id]?.version ?? 0,
  ]);
  const names = list.flatMap((r) => (r === row ? [] : [r.entry.name]));
  return {
    id: row?.entry.id ?? createGlobalId(),
    name: row ? name : freeName(names, name),
    kind,
    category: o.category?.trim() || row?.entry.category || defaultCategory(kind),
    version: Math.max(0, ...versions) + 1,
    savedAt: new Date().toISOString(),
  };
}

/**
 * Totéž id má prohlížeč i projekt s jiným obsahem: nová verze jde na obě místa a podoba, kterou uživatel
 * neupravoval, zůstane vedle jako „… (2)“. Při stejné verzi nejde poznat, ze které kopie vznikla, zůstanou obě.
 */
function asideOf(s: Session, row: LibraryRow | undefined) {
  const here = row && atypLibraryState().entries.get(row.entry.id);
  const own = row && s.model.atypLibrary[row.entry.id];
  if (!row || !here || !own || (row.browserId && row.projectId)) return { browser: null, project: false };
  const tie = here.version === own.version;
  return { browser: tie || !row.browserId ? here : null, project: tie || !row.projectId };
}

/** Uloží atyp nebo sestavu do knihovny (nová položka, nebo nová verze `replaceId`); null = chyba. */
export async function saveToAtypLibrary(s: Session, id: Id, o: SaveAtyp): Promise<AtypEntry | null> {
  const p = packForLibrary(s, id);
  if (!p) return null;
  const same = o.mode === 'new' ? undefined : sameAtypEntry(s, o.name, p.kind);
  const key = o.replaceId ?? same?.id;
  const row = key ? libraryRow(s, key) : undefined;
  try {
    const e: AtypEntry = { ...headOf(s, o, p.kind, row), package: p.pkg };
    const aside = asideOf(s, row);
    if (aside.browser) {
      const names = [...atypLibraryState().entries.values()].map((x) => x.name);
      const other = freeName([...names, e.name], aside.browser.name);
      await atypStore().put({ ...aside.browser, id: createGlobalId(), name: other });
    }
    await atypStore().put(e);
    await refreshAtypLibrary();
    const itemId = row?.projectId ?? e.id;
    const { name, version, category, savedAt } = e;
    const r = s.run('atypLibrary.save', {
      ...{ id, itemId, name, version, category, savedAt },
      ...(aside.project && { keepOld: true }),
    });
    if (r.ok) s.toast(`Uloženo do Moje atypy: „${name}“ (verze ${version}).`, 'ok');
    return e;
  } catch (e) {
    s.toast(`Uložení do Moje atypy se nepodařilo: ${why(e)}`, 'bad');
    return null;
  }
}

/** Položky, které má jen prohlížeč: soubor ani šablona je zatím nenesou. */
export const browserOnlyAtyps = (s: Session): AtypEntry[] =>
  atypLibraryOf(s).list.flatMap((r) => (r.projectId ? [] : [r.entry]));

/** Přidá do projektu všechno, co má jen prohlížeč (jeden krok Zpět); v prohlížeči zůstane. */
export function addBrowserAtyps(s: Session): number {
  const list = browserOnlyAtyps(s);
  return list.length && addToProject(s, list, 'both') ? list.length : 0;
}

/** Export celé knihovny (nebo jedné položky `id`) do souboru .json. */
export async function exportAtypLibrary(s: Session, id?: string) {
  try {
    const lib = atypLibraryOf(s);
    const one = id ? libraryRow(s, id)?.entry : undefined;
    const names = new Set<string>();
    // Druhá podoba téže položky jde do souboru jako samostatná, jinak by ji import přepsal první.
    const all = lib.list.map((r) => {
      const name = freeName([...names], r.entry.name);
      names.add(name);
      return r.key === r.entry.id ? { ...r.entry, name } : { ...r.entry, name, id: createGlobalId() };
    });
    const text = one ? serializeAtypLibrary([one]) : serializeAtypLibrary(all, lib.categories);
    const name = await saveAtypLibraryFile(atypLibraryFileName(one?.name ?? 'Moje atypy'), text);
    if (name) s.toast(`Uloženo do souboru: ${name}`, 'ok');
  } catch (e) {
    s.toast(`Knihovnu se nepodařilo uložit do souboru: ${why(e)}`, 'bad');
  }
}

/** Položky, které má jen projekt: import je bere jako známé. */
const projectOnly = (s: Session): AtypEntry[] =>
  atypLibraryOf(s).list.flatMap((r) => (!r.browserId && free.browser(r) ? [r.entry] : []));

/** Import ze souboru, krok 1: přečte soubor a vrátí plán (řádky se stavem a výchozí volbou); null = zrušeno. */
export async function planAtypImport(s: Session): Promise<{ text: string; rows: ImportRow[] } | null> {
  try {
    const text = await openAtypLibraryFile();
    if (text === null) return null;
    const plan = await atypStore().importPlan(text, projectOnly(s));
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
    // Podobu, kterou má projekt jinak než prohlížeč, volba v okně neukázala: zůstane.
    const { list } = atypLibraryOf(s);
    const apart = new Set(list.flatMap((r) => (r.browserId || free.browser(r) ? [] : [r.entry.id])));
    const r = await atypStore().importText(text, picks, projectOnly(s));
    const written = r.written.filter((e) => !apart.has(e.id));
    addToProject(s, written, 'replace');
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

type ItemOp = Extract<AtypLibraryOp, { readonly id: string }>;
type CategoryOp = Exclude<AtypLibraryOp, ItemOp>;

async function manageCategory(s: Session, op: CategoryOp) {
  const lib = atypLibraryOf(s);
  // Kontrola nad oběma místy najednou: prázdná kategorie a volný název.
  manageAtypLibrary({ entries: [...lib.entries.values()], categories: lib.categories }, op, {
    newId: createGlobalId,
    now: '',
  });
  const name = op.op === 'renameCategory' ? op.from : op.name;
  const fresh = op.op === 'createCategory';
  const has = (names: readonly string[], entries: readonly { readonly category: string }[]) =>
    names.includes(name) || entries.some((e) => e.category === name);
  const own = Object.values(s.model.atypCategories).map((c) => c.name);
  const known = atypLibraryState();
  if (fresh || has(known.categories, [...known.entries.values()])) await atypStore().manage(op);
  if (fresh || has(own, Object.values(s.model.atypLibrary))) s.run('atypLibrary.edit', op);
}

async function manageItem(s: Session, op: ItemOp): Promise<AtypEntry | null> {
  const row = libraryRow(s, op.id);
  if (!row) throw new Error('Položka v knihovně už není');
  if (op.op === 'duplicate') {
    const lib = { entries: [...atypLibraryOf(s).entries.values()], categories: [] };
    const e = duplicateEntry(lib, row.key, createGlobalId(), new Date().toISOString());
    await atypStore().put(e);
    addToProject(s, [e], 'both');
    return e;
  }
  const change =
    op.op === 'rename' ? { name: op.name.trim() } : op.op === 'move' ? { category: op.category } : null;
  if (op.op === 'rename' && !op.name.trim()) throw new Error('Název nesmí být prázdný');
  if (row.browserId) await atypStore().manage({ ...op, id: row.browserId });
  else if (change && free.browser(row)) await atypStore().put({ ...row.entry, ...change });
  if (row.projectId) s.run('atypLibrary.edit', { ...op, id: row.projectId });
  else if (change && free.project(s, row)) addToProject(s, [{ ...row.entry, ...change }], 'both');
  return null;
}

/** Správa knihovny (přejmenovat, přesunout, duplikovat, smazat, kategorie); ok = povedlo se (chybu ohlásí), entry = nová položka duplikátu. */
export async function manageAtyp(
  s: Session,
  op: AtypLibraryOp,
): Promise<{ ok: boolean; entry: AtypEntry | null }> {
  try {
    const entry = 'id' in op ? await manageItem(s, op) : (await manageCategory(s, op), null);
    await refreshAtypLibrary();
    return { ok: true, entry };
  } catch (e) {
    await refreshAtypLibrary();
    s.toast(why(e), 'bad');
    return { ok: false, entry: null };
  }
}

/** Položka čekající na vložení kliknutím (nástroj atyp). */
let placing: string | null = null;
export const atypPlacing = (s: Session): AtypEntry | null =>
  (placing ? libraryEntry(s, placing) : null) ?? null;

/** Klik na položku v Moje atypy: zapne nástroj vkládání (obrys pod kurzorem, mezerník otočí). */
export function startAtypPlacing(s: Session, itemId: string) {
  placing = itemId;
  s.setTool('atyp');
}
