// Soubor položky Moje atypy a export knihovny (A5b 3, 7): JSON { format, id, name, kind, version, savedAt,
// schemaVersion, package }. Balíček projde stejnou kontrolou a migrací jako schránka mezi projekty (základy 9,
// 35); neznámý formát nebo chybné pole = odmítnutí s českým důvodem, nic se nemění.
import { serializeClipPackage } from '../clipboard/platform.ts';
import { readClipPackage } from '../clipboard/read.ts';
import { CommandFailure } from '../commands/types.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { defaultCategory } from './categories.ts';
import { entryAssembly, entryCabinet } from './pack.ts';
import {
  ATYP_ENTRY_FORMAT,
  ATYP_KINDS,
  ATYP_LIBRARY_FORMAT,
  type AtypEntry,
  type AtypEntryMeta,
  type AtypKind,
} from './types.ts';

export type AtypEntryLoad =
  { readonly ok: true; readonly entry: AtypEntry } | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const KNOWN = new Set([
  'format',
  'id',
  'name',
  'kind',
  'category',
  'version',
  'savedAt',
  'schemaVersion',
  'package',
]);

/** Hlavička z objektu souboru; chybné pole = český důvod. */
function readMeta(raw: Record<string, unknown>): AtypEntryMeta | string {
  const { id, name, kind, category, version, savedAt } = raw;
  const odd = Object.keys(raw).find((k) => !KNOWN.has(k));
  if (odd) return `neznámé pole „${odd}“`;
  if (typeof id !== 'string' || !id) return 'chybí id';
  if (typeof name !== 'string' || !name.trim()) return 'chybí název';
  if (!ATYP_KINDS.includes(kind as AtypKind)) return `neznámý druh „${String(kind)}“`;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return 'chybná verze';
  if (category !== undefined && (typeof category !== 'string' || !category.trim())) return 'chybná kategorie';
  const at = typeof savedAt === 'string' ? savedAt : '';
  const cat = typeof category === 'string' ? category.trim() : defaultCategory(kind as AtypKind);
  return { id, name, kind: kind as AtypKind, category: cat, version, savedAt: at };
}

/** Kontrola, že balíček odpovídá druhu položky. */
export function checkEntryPackage(e: AtypEntry): void {
  if (e.kind === 'assembly') entryAssembly(e.package);
  else entryCabinet(e.package);
}

/** Objekt položky do JSON (nečíslo v modelu odmítne jako uložení projektu). */
export function entryObject(e: AtypEntry): Record<string, unknown> {
  const { package: pkg, ...meta } = e;
  return {
    format: ATYP_ENTRY_FORMAT,
    ...meta,
    schemaVersion: pkg.model.schemaVersion,
    package: JSON.parse(serializeClipPackage(pkg)) as unknown,
  };
}

export const serializeAtypEntry = (e: AtypEntry): string => JSON.stringify(entryObject(e));

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Položka ze souboru (text nebo rozebraný JSON); balíček projde migrací. */
export function parseAtypEntry(input: unknown): AtypEntryLoad {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Soubor není platný JSON' };
    }
  }
  if (!isRecord(raw) || raw['format'] !== ATYP_ENTRY_FORMAT)
    return { ok: false, error: 'Soubor není atyp z knihovny Moje atypy' };
  const meta = readMeta(raw);
  if (typeof meta === 'string') return { ok: false, error: `Atyp v knihovně je poškozený: ${meta}` };
  try {
    const entry = { ...meta, package: readClipPackage(raw['package']) };
    checkEntryPackage(entry);
    return { ok: true, entry };
  } catch (e) {
    return { ok: false, error: `Atyp „${meta.name}“: ${why(e)}` };
  }
}

/** Jen hlavička bez migrace (rychlý seznam); null = nečitelný soubor. */
export function peekAtypEntry(text: string): (AtypEntryMeta & { schemaVersion: number }) | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw['format'] !== ATYP_ENTRY_FORMAT) return null;
    const meta = readMeta(raw);
    const v = raw['schemaVersion'];
    if (typeof meta === 'string') return null;
    return { ...meta, schemaVersion: typeof v === 'number' ? v : SCHEMA_VERSION };
  } catch {
    return null;
  }
}

/** Text exportu knihovny. */
export function serializeAtypLibrary(
  entries: readonly AtypEntry[],
  categories: readonly string[] = [],
): string {
  return JSON.stringify(libraryObject(entries, categories));
}

/** Objekt exportu knihovny (vlastní kategorie jdou s ním, i prázdné). */
export function libraryObject(entries: readonly AtypEntry[], categories: readonly string[] = []) {
  return {
    format: ATYP_LIBRARY_FORMAT,
    ...(categories.length && { categories: [...categories] }),
    entries: entries.map(entryObject),
  };
}

export interface AtypLibraryLoad {
  readonly entries: readonly AtypEntry[];
  /** Nečitelné položky s důvodem (ostatní se načtou). */
  readonly broken: readonly string[];
  /** Vlastní kategorie uložené v exportu (i prázdné). */
  readonly categories: readonly string[];
}

function entryList(raw: unknown): unknown[] | null {
  if (isRecord(raw) && raw['format'] === ATYP_LIBRARY_FORMAT && Array.isArray(raw['entries']))
    return raw['entries'] as unknown[];
  if (isRecord(raw) && raw['format'] === ATYP_ENTRY_FORMAT) return [raw];
  return null;
}

/** Export knihovny nebo jedna položka → položky. Celý soubor nečitelný = chyba s důvodem. */
export function parseAtypLibrary(input: unknown): AtypLibraryLoad {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      throw new CommandFailure('invalid-params', 'Soubor knihovny Moje atypy není platný JSON');
    }
  }
  const list = entryList(raw);
  if (!list) throw new CommandFailure('invalid-params', 'Soubor není knihovna ani atyp Moje atypy');
  const entries: AtypEntry[] = [];
  const broken: string[] = [];
  for (const item of list) {
    const r = parseAtypEntry(item);
    if (r.ok) entries.push(r.entry);
    else broken.push(r.error);
  }
  const cats = isRecord(raw) && Array.isArray(raw['categories']) ? raw['categories'] : [];
  const categories = cats.filter((c): c is string => typeof c === 'string' && !!c.trim());
  return { entries, broken, categories };
}
