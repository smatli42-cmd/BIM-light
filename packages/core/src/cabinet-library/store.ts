// Knihovna skříní přes Platform (STAV-nabytek-knihovna; vzor TemplateStore): složka `skrine/`, soubor
// `<id>.bimskr`. Nečitelný soubor se v seznamu ukáže jako poškozený, nic se nesmaže ani nepřepíše (základ 35).
import type { ClipPackage } from '../clipboard/types.ts';
import { createGlobalId } from '../ids/index.ts';
import type { Platform } from '../persistence/platform.ts';
import {
  entryCabinet,
  parseCabinetEntry,
  parseCabinetLibrary,
  peekCabinetEntry,
  serializeCabinetEntry,
  serializeCabinetLibrary,
  type CabinetEntryLoad,
} from './file.ts';
import {
  CABINET_ENTRY_EXTENSION,
  CABINET_LIBRARY_DIR,
  CABINET_LIBRARY_EXTENSION,
  type CabinetEntry,
  type CabinetEntryMeta,
} from './types.ts';

export type StoredCabinetEntry =
  | (CabinetEntryMeta & {
      readonly file: string;
      readonly schemaVersion: number;
      readonly broken?: undefined;
    })
  | { readonly file: string; readonly broken: string };

export interface SaveCabinetInput {
  readonly name: string;
  readonly set?: string;
  /** Přepsat položku s tímto id (nová verze); chybí = nová položka. */
  readonly replaceId?: string;
}

export interface CabinetImportResult {
  readonly added: readonly string[];
  readonly updated: readonly string[];
  /** Přeskočené (v knihovně je novější verze) s důvodem. */
  readonly skipped: readonly string[];
  readonly broken: readonly string[];
}

const clean = (s: string | undefined) => (s ?? '').trim();

export class CabinetLibraryStore {
  constructor(
    private readonly platform: Platform,
    private readonly dir = CABINET_LIBRARY_DIR,
    private readonly newId: () => string = () => createGlobalId(),
  ) {}

  private path(id: string) {
    return `${this.dir}/${id.replace(/[\\/:*?"<>|]+/g, '_')}${CABINET_ENTRY_EXTENSION}`;
  }

  private write(e: CabinetEntry) {
    return this.platform.writeTextAtomic(this.path(e.id), serializeCabinetEntry(e));
  }

  /** Položky podle sady a názvu; poškozené soubory na konci s důvodem. */
  async list(): Promise<StoredCabinetEntry[]> {
    const files = (await this.platform.list(this.dir)).filter((f) => f.endsWith(CABINET_ENTRY_EXTENSION));
    const out: StoredCabinetEntry[] = [];
    for (const file of files) {
      const text = await this.platform.readText(`${this.dir}/${file}`).catch(() => null);
      const meta = text === null ? null : peekCabinetEntry(text);
      out.push(meta ? { ...meta, file } : { file, broken: 'Soubor není čitelná skříň z knihovny' });
    }
    const key = (t: StoredCabinetEntry) => ('name' in t ? `0${t.set}\u0001${t.name}` : `1${t.file}`);
    return out.sort((a, b) => key(a).localeCompare(key(b), 'cs'));
  }

  /** Položka podle id (balíček projde migrací). */
  async read(id: string): Promise<CabinetEntryLoad> {
    const path = this.path(id);
    if (!(await this.platform.exists(path))) return { ok: false, error: `Skříň ${id} v knihovně není` };
    return parseCabinetEntry(await this.platform.readText(path));
  }

  /** Uloží balíček skříně; přepsání stejného id zvýší verzi. */
  async save(pkg: ClipPackage, input: SaveCabinetInput): Promise<CabinetEntry> {
    entryCabinet(pkg);
    const name = clean(input.name);
    if (!name) throw new Error('Skříň v knihovně musí mít název');
    let id = this.newId();
    let version = 1;
    if (input.replaceId) {
      const old = await this.read(input.replaceId);
      if (!old.ok) throw new Error(old.error);
      id = old.entry.id;
      version = old.entry.version + 1;
    }
    const e: CabinetEntry = {
      id,
      name,
      set: clean(input.set),
      version,
      savedAt: this.platform.now().toISOString(),
      package: pkg,
    };
    await this.write(e);
    return e;
  }

  /** Přejmenuje nebo přesune do jiné sady; verze se nemění (obsah zůstal). */
  async rename(id: string, name: string, set?: string): Promise<CabinetEntry> {
    const r = await this.read(id);
    if (!r.ok) throw new Error(r.error);
    if (!clean(name)) throw new Error('Skříň v knihovně musí mít název');
    const e = { ...r.entry, name: clean(name), set: set === undefined ? r.entry.set : clean(set) };
    await this.write(e);
    return e;
  }

  remove(idOrFile: string): Promise<void> {
    const file = idOrFile.endsWith(CABINET_ENTRY_EXTENSION) ? `${this.dir}/${idOrFile}` : this.path(idOrFile);
    return this.platform.remove(file);
  }

  /** Text exportu: celá knihovna, nebo jen sada `set` (poškozené položky se vynechají). */
  async exportText(set?: string): Promise<string> {
    const entries: CabinetEntry[] = [];
    for (const s of await this.list()) {
      if (s.broken !== undefined || (set !== undefined && s.set !== set)) continue;
      const r = await this.read(s.id);
      if (r.ok) entries.push(r.entry);
    }
    return serializeCabinetLibrary(entries);
  }

  /** Nahraje export (nebo jednu položku); stejné id přepíše jen novější nebo stejnou verzi. */
  async importText(text: string): Promise<CabinetImportResult> {
    const lib = parseCabinetLibrary(text);
    const added: string[] = [];
    const updated: string[] = [];
    const skipped: string[] = [];
    const broken = [...lib.broken];
    for (const e of lib.entries) {
      const exists = await this.platform.exists(this.path(e.id));
      const old = exists ? await this.read(e.id) : null;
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

/** Název souboru exportu („Kuchyň – spodní.bimskrine“). */
export const cabinetLibraryFileName = (name: string) =>
  `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'knihovna-skrini'}${CABINET_LIBRARY_EXTENSION}`;
