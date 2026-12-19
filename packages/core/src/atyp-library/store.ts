// Knihovna Moje atypy přes Platform (A5b 3, Rozhodl Code A5b-2; vzor TemplateStore): složka `atypy/`, soubor
// `<id>.json`. Nečitelný soubor se v seznamu ukáže jako poškozený s důvodem, nic se nesmaže ani nepřepíše
// (základ 35). Uložení se stejným názvem a druhem = nová verze téže položky (A5b 5).
import type { ClipPackage } from '../clipboard/types.ts';
import { createGlobalId } from '../ids/index.ts';
import type { Platform } from '../persistence/platform.ts';
import {
  checkEntryPackage,
  parseAtypEntry,
  parseAtypLibrary,
  peekAtypEntry,
  serializeAtypEntry,
  serializeAtypLibrary,
  type AtypEntryLoad,
} from './file.ts';
import {
  ATYP_FILE_EXTENSION,
  ATYP_LIBRARY_DIR,
  type AtypEntry,
  type AtypEntryMeta,
  type AtypKind,
} from './types.ts';

export type StoredAtypEntry =
  | (AtypEntryMeta & { readonly file: string; readonly schemaVersion: number; readonly broken?: undefined })
  | { readonly file: string; readonly broken: string };

export interface SaveAtypInput {
  readonly name: string;
  readonly kind: AtypKind;
  /** Přepsat položku s tímto id (nová verze); chybí = nová položka. */
  readonly replaceId?: string;
}

export interface AtypImportResult {
  readonly added: readonly string[];
  readonly updated: readonly string[];
  /** Přeskočené (v knihovně je novější verze) s důvodem. */
  readonly skipped: readonly string[];
  readonly broken: readonly string[];
}

const clean = (s: string | undefined) => (s ?? '').trim();
const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_');

export class AtypLibraryStore {
  constructor(
    private readonly platform: Platform,
    private readonly dir = ATYP_LIBRARY_DIR,
    private readonly newId: () => string = () => createGlobalId(),
  ) {}

  private path(id: string) {
    return `${this.dir}/${safe(id)}${ATYP_FILE_EXTENSION}`;
  }

  private write(e: AtypEntry) {
    return this.platform.writeTextAtomic(this.path(e.id), serializeAtypEntry(e));
  }

  /** Položky podle druhu a názvu; poškozené soubory na konci s důvodem. */
  async list(): Promise<StoredAtypEntry[]> {
    const files = (await this.platform.list(this.dir)).filter((f) => f.endsWith(ATYP_FILE_EXTENSION));
    const out: StoredAtypEntry[] = [];
    for (const file of files) {
      const text = await this.platform.readText(`${this.dir}/${file}`).catch(() => null);
      const meta = text === null ? null : peekAtypEntry(text);
      out.push(meta ? { ...meta, file } : { file, broken: 'Soubor není čitelný atyp z knihovny' });
    }
    const key = (t: StoredAtypEntry) => ('name' in t ? `0${t.kind}\u0001${t.name}` : `1${t.file}`);
    return out.sort((a, b) => key(a).localeCompare(key(b), 'cs'));
  }

  /** Položka podle id (balíček projde migrací). */
  async read(id: string): Promise<AtypEntryLoad> {
    const path = this.path(id);
    if (!(await this.platform.exists(path))) return { ok: false, error: `Atyp ${id} v knihovně není` };
    return parseAtypEntry(await this.platform.readText(path));
  }

  /** Uloží balíček; přepsání stejného id zvýší verzi. */
  async save(pkg: ClipPackage, input: SaveAtypInput): Promise<AtypEntry> {
    const name = clean(input.name);
    if (!name) throw new Error('Atyp v knihovně musí mít název');
    let id = this.newId();
    let version = 1;
    if (input.replaceId) {
      const old = await this.read(input.replaceId);
      if (!old.ok) throw new Error(old.error);
      id = old.entry.id;
      version = old.entry.version + 1;
    }
    const savedAt = this.platform.now().toISOString();
    const e: AtypEntry = { id, name, kind: input.kind, version, savedAt, package: pkg };
    checkEntryPackage(e);
    await this.write(e);
    return e;
  }

  /** Přejmenuje položku; verze se nemění (obsah zůstal). */
  async rename(id: string, name: string): Promise<AtypEntry> {
    const r = await this.read(id);
    if (!r.ok) throw new Error(r.error);
    if (!clean(name)) throw new Error('Atyp v knihovně musí mít název');
    const e = { ...r.entry, name: clean(name) };
    await this.write(e);
    return e;
  }

  /** Smaže položku podle id nebo názvu souboru (i poškozenou). */
  remove(idOrFile: string): Promise<void> {
    const own = idOrFile.endsWith(ATYP_FILE_EXTENSION);
    return this.platform.remove(own ? `${this.dir}/${idOrFile}` : this.path(idOrFile));
  }

  /** Text exportu: celá knihovna, nebo jen položka `id` (poškozené položky se vynechají). */
  async exportText(id?: string): Promise<string> {
    const entries: AtypEntry[] = [];
    for (const s of await this.list()) {
      if (s.broken !== undefined || (id !== undefined && s.id !== id)) continue;
      const r = await this.read(s.id);
      if (r.ok) entries.push(r.entry);
    }
    return serializeAtypLibrary(entries);
  }

  /** Nahraje export (nebo jednu položku); stejné id přepíše jen novější nebo stejnou verzi. */
  async importText(text: string): Promise<AtypImportResult> {
    const lib = parseAtypLibrary(text);
    const added: string[] = [];
    const updated: string[] = [];
    const skipped: string[] = [];
    const broken = [...lib.broken];
    for (const e of lib.entries) {
      const old = (await this.platform.exists(this.path(e.id))) ? await this.read(e.id) : null;
      if (old && !old.ok) {
        broken.push(`${old.error} – poškozený soubor se stejným id nejdřív smaž`);
        continue;
      }
      if (old?.ok && old.entry.version > e.version) {
        skipped.push(`„${old.entry.name}“: v knihovně je novější verze (${old.entry.version})`);
        continue;
      }
      await this.write(e);
      (old ? updated : added).push(e.name);
    }
    return { added, updated, skipped, broken };
  }
}

/** Název souboru exportu („Moje atypy.json“). */
export const atypLibraryFileName = (name: string) =>
  `${safe(name).trim() || 'moje-atypy'}${ATYP_FILE_EXTENSION}`;
