// Moje atypy v projektu (pokyn uživatele 2026-12-28: šablona nese všechno, co si uživatel uloží). Položka je
// tatáž jako v prohlížeči nebo v souboru knihovny; balíček je v záznamu jako text, takže ho neprochází nic, co
// pracuje s prvky projektu, a starší se převede při čtení stejně jako soubor položky. Stejný je podle obsahu:
// dvě uložení téhož kusu se liší jen verzí a datem.
import { readClipPackage } from '../clipboard/read.ts';
import { serializeClipPackage } from '../clipboard/platform.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import type { IdGenerator } from '../ids/index.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { fingerprint } from '../standards/fingerprint.ts';
import { freeName, isDefaultCategory, isNumberedCopy } from './categories.ts';
import { checkEntryPackage, type AtypEntryLoad } from './file.ts';
import type { AtypLibraryData } from './manage.ts';
import { withoutProjectData } from './pack.ts';
import type { AtypCategory, AtypEntry, AtypLibraryItem } from './types.ts';

/** Záznam projektu z položky knihovny. */
export function itemOfEntry(e: AtypEntry): AtypLibraryItem {
  const { package: pkg, id, name, kind, category, version, savedAt } = e;
  const data = serializeClipPackage(withoutProjectData(pkg));
  return { id, name, kind, category, version, savedAt, data };
}

const READ = new Map<string, ClipPackage | string>();
/** Kolik rozebraných balíčků zůstává v paměti (náhledy se kreslí při každém překreslení). */
const KEEP = 500;

/** Balíček záznamu po převodu na dnešní formát; text = důvod, proč nejde načíst. */
function packageOf(r: AtypLibraryItem): ClipPackage | string {
  const known = READ.get(r.data);
  if (known !== undefined) return known;
  let out: ClipPackage | string;
  try {
    out = readClipPackage(r.data);
    checkEntryPackage({ ...r, package: out });
  } catch (e) {
    out = e instanceof Error ? e.message : String(e);
  }
  if (READ.size >= KEEP) READ.delete(READ.keys().next().value as string);
  READ.set(r.data, out);
  return out;
}

const ENTRIES = new WeakMap<AtypLibraryItem, AtypEntryLoad>();

/** Položka knihovny ze záznamu projektu. */
export function entryOfItem(r: AtypLibraryItem): AtypEntryLoad {
  const known = ENTRIES.get(r);
  if (known) return known;
  const { data: _d, ...meta } = r;
  const pkg = packageOf(r);
  const out: AtypEntryLoad =
    typeof pkg === 'string'
      ? { ok: false, error: `Atyp „${r.name}“: ${pkg}` }
      : { ok: true, entry: { ...meta, package: pkg } };
  ENTRIES.set(r, out);
  return out;
}

export interface ProjectAtyps extends AtypLibraryData {
  /** Záznamy, které nejdou načíst, s důvodem; v projektu zůstávají. */
  readonly broken: readonly { readonly id: string; readonly name: string; readonly error: string }[];
}

/** Moje atypy projektu ve tvaru knihovny. */
export function projectAtyps(m: Model): ProjectAtyps {
  const entries: AtypEntry[] = [];
  const broken: { id: string; name: string; error: string }[] = [];
  for (const r of Object.values(m.atypLibrary)) {
    const e = entryOfItem(r);
    if (e.ok) entries.push(e.entry);
    else broken.push({ id: r.id, name: r.name, error: e.error });
  }
  return { entries, categories: Object.values(m.atypCategories).map((c) => c.name), broken };
}

const PRINTS = new WeakMap<ClipPackage, string>();
/** Podlaží a budova balíčku jsou jen místo, odkud se kus uložil. */
const CONTENT = RECORD_PARTS.filter((p) => p !== 'storeys' && p !== 'buildings');

/** Otisk obsahu položky: kusy, spotřebiče, materiály, profily, styly čel a šrafy; bez názvu, verze a projektu. */
export function atypContent(e: Pick<AtypEntry, 'kind' | 'package'>): string {
  const known = PRINTS.get(e.package);
  if (known) return known;
  const m = e.package.model;
  const parts = CONTENT.map((p) => [p, m[p] ?? {}]);
  const print = fingerprint([e.kind, parts, m.display.hatches, m.display.appearances ?? {}]);
  PRINTS.set(e.package, print);
  return print;
}

/** Porovnání dvou záznamů při přenosu: název, druh a obsah; nečitelný podle textu. */
export function itemContent(r: AtypLibraryItem): Record<string, unknown> {
  const pkg = packageOf(r);
  const content = typeof pkg === 'string' ? r.data : atypContent({ kind: r.kind, package: pkg });
  return { name: r.name, kind: r.kind, content };
}

/** Zapíše do projektu položky knihovny; nezměněné záznamy zůstanou tytéž objekty. */
export function withAtyps(m: Model, entries: readonly AtypEntry[]): Model {
  if (!entries.length) return m;
  const next = Object.fromEntries(entries.map((e) => [e.id, itemOfEntry(e)]));
  return { ...m, atypLibrary: { ...m.atypLibrary, ...next } };
}

/** Seznam vlastních kategorií projektu podle názvů (nové dostanou id, chybějící zmizí). */
export function withCategories(m: Model, names: readonly string[], newId: IdGenerator): Model {
  const own = [...new Set(names.map((n) => n.trim()))].filter((n) => n && !isDefaultCategory(n));
  const old = Object.values(m.atypCategories);
  if (own.length === old.length && own.every((n, i) => old[i]?.name === n)) return m;
  const list = own.map((name): AtypCategory => old.find((c) => c.name === name) ?? { id: newId(), name });
  return { ...m, atypCategories: Object.fromEntries(list.map((c) => [c.id, c])) };
}

/** Co s položkou, kterou projekt má s jiným obsahem: nechat obě, přepsat stejné id, přeskočit. */
export const ADD_MODES = ['both', 'replace', 'skip'] as const;
export type AddMode = (typeof ADD_MODES)[number];

export interface AddedAtyps {
  readonly model: Model;
  /** Id položek v projektu ve stejném pořadí jako vstup (i těch, které už měl). */
  readonly ids: readonly string[];
  readonly added: readonly string[];
  readonly replaced: readonly string[];
}

/** Táž položka pod jiným id: stejný druh a obsah, stejný název nebo jeho číslovaná kopie „… (2)“. */
export function twinOf(have: readonly AtypEntry[], e: AtypEntry): AtypEntry | undefined {
  const same = have.filter((x) => x.kind === e.kind && isNumberedCopy(x.name, e.name));
  const exact = same.filter((x) => x.name === e.name);
  return [...exact, ...same].find((x) => atypContent(x) === atypContent(e));
}

/** Dosavadní podoba položky vedle nové: nové id a volný název. */
export function setAside(m: Model, old: AtypEntry, newId: IdGenerator): Model {
  const names = Object.values(m.atypLibrary).map((r) => r.name);
  return withAtyps(m, [{ ...old, id: newId(), name: freeName(names, old.name) }]);
}

/** Co projekt pod id nebo názvem položky už má a co s tím podle režimu. */
function fate(m: Model, e: AtypEntry, mode: AddMode): { keep: string } | { write: string | null } {
  const have = projectAtyps(m).entries;
  if (m.atypLibrary[e.id]) {
    const own = have.find((x) => x.id === e.id);
    // Stejný obsah: jen přepsání převezme i název, verzi a kategorii.
    if (mode === 'replace') return { write: e.id };
    const same = own && atypContent(own) === atypContent(e);
    if (same || mode === 'skip') return { keep: e.id };
    const twin = twinOf(have, e);
    return twin ? { keep: twin.id } : { write: null };
  }
  const twin =
    twinOf(have, e) ??
    (mode === 'skip' ? have.find((x) => x.name === e.name && x.kind === e.kind) : undefined);
  return twin ? { keep: twin.id } : { write: e.id };
}

/** Přidá položky do projektu: stejný obsah se nezdvojí, u shody názvu nebo id s jiným obsahem rozhoduje režim. */
export function addAtyps(
  model: Model,
  incoming: readonly AtypEntry[],
  mode: AddMode,
  newId: IdGenerator,
): AddedAtyps {
  let m = model;
  const ids: string[] = [];
  const [added, replaced]: [string[], string[]] = [[], []];
  for (const e of incoming) {
    const f = fate(m, e, mode);
    if ('keep' in f) {
      ids.push(f.keep);
      continue;
    }
    const id = f.write ?? newId();
    const names = Object.values(m.atypLibrary).flatMap((r) => (r.id === id ? [] : [r.name]));
    const next = { ...e, id, name: freeName(names, e.name) };
    (m.atypLibrary[id] ? replaced : added).push(next.name);
    m = withAtyps(m, [next]);
    ids.push(id);
  }
  return { model: m, ids, added, replaced };
}
