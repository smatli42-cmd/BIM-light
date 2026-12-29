// Knihovna Moje atypy přes Platform (A5b 3, Rozhodl Code A5b-2; vzor TemplateStore): složka `atypy/`, soubor
// `<id>.json`. Nečitelný soubor se v seznamu ukáže jako poškozený s důvodem, nic se nesmaže ani nepřepíše
// (základ 35). Uložení se stejným názvem a druhem = nová verze téže položky (A5b 5).
import type { ClipPackage } from '../clipboard/types.ts';
import { createGlobalId } from '../ids/index.ts';
import type { Platform } from '../persistence/platform.ts';
import { defaultCategory, freeName, isDefaultCategory } from './categories.ts';
import {
  checkEntryPackage,
  parseAtypEntry,
  parseAtypLibrary,
  peekAtypEntry,
  serializeAtypEntry,
  serializeAtypLibrary,
  type AtypEntryLoad,
} from './file.ts';
import { applyImport, importPlan, type ImportPick, type ImportRow } from './import.ts';
import { duplicateEntry, manageAtypLibrary, type AtypLibraryOp } from './manage.ts';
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
  /** Kategorie; chybí = podle druhu (nová) / dosavadní (nová verze). */
  readonly category?: string;
  /**
   * Název už v knihovně je (maketa bod 4): `version` = nová verze té položky (výchozí), `new` = nová položka
   * „Název (2)“. Bez shody názvu se vždy založí nová položka.
   */
  readonly mode?: 'version' | 'new';
}

export interface AtypImportResult {
  readonly added: readonly string[];
  readonly updated: readonly string[];
  /** Přeskočené položky (volba Přeskočit nebo výchozí u stejné a starší verze). */
  readonly skipped: readonly string[];
  readonly broken: readonly string[];
  /** Poškozené soubory knihovny, na jejichž místo se zapsalo: zůstaly vedle pod tímto názvem. */
  readonly kept: readonly string[];
  /** Zapsané položky (aplikace je dá i do projektu). */
  readonly written: readonly AtypEntry[];
}

const clean = (s: string | undefined) => (s ?? '').trim();
const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_');
/** Soubor vlastních kategorií (řádek = název); nekončí .json, seznam položek ho přeskočí. */
const CATEGORIES_FILE = 'kategorie.txt';
/** Záloha poškozeného souboru, na jehož místo přišla položka z importu (základ 35). */
const KEPT = '.poskozeny';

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

  /** Zapíše položku, jak je (tatáž je i v projektu); kategorii přidá mezi vlastní. */
  async put(e: AtypEntry): Promise<void> {
    checkEntryPackage(e);
    await this.write(e);
    await this.addCategories([e.category]);
  }

  /** Doplní vlastní kategorie; výchozí a známé přeskočí. */
  async addCategories(names: readonly string[]): Promise<void> {
    const own = await this.categories();
    const fresh = [...new Set(names)].filter((c) => c.trim() && !isDefaultCategory(c) && !own.includes(c));
    if (fresh.length) await this.writeCategories([...own, ...fresh]);
  }

  /** Položky podle druhu a názvu; poškozené soubory na konci s důvodem. */
  async list(): Promise<StoredAtypEntry[]> {
    const files = (await this.platform.list(this.dir)).filter((f) => f.endsWith(ATYP_FILE_EXTENSION));
    const out: StoredAtypEntry[] = [];
    for (const file of files) {
      if (file.includes(`${KEPT}-`)) {
        out.push({ file, broken: 'Záloha poškozeného souboru, který nahradil import' });
        continue;
      }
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

  /** Vlastní kategorie (soubor kategorie.txt; chybí = žádné). */
  async categories(): Promise<string[]> {
    const path = `${this.dir}/${CATEGORIES_FILE}`;
    if (!(await this.platform.exists(path))) return [];
    const text = await this.platform.readText(path).catch(() => '');
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }

  private writeCategories(list: readonly string[]) {
    return this.platform.writeTextAtomic(`${this.dir}/${CATEGORIES_FILE}`, list.join('\n'));
  }

  /** Čitelné položky celé (pro správu a export). */
  private async all(): Promise<AtypEntry[]> {
    const out: AtypEntry[] = [];
    for (const s of await this.list()) {
      if (s.broken !== undefined) continue;
      const r = await this.read(s.id);
      if (r.ok) out.push(r.entry);
    }
    return out;
  }

  /** Položka stejného názvu a druhu, které by uložení dalo novou verzi (maketa bod 4). */
  async sameName(name: string, kind: AtypKind): Promise<AtypEntryMeta | undefined> {
    const rows = await this.list();
    for (const r of rows) if (r.broken === undefined && r.name === clean(name) && r.kind === kind) return r;
    return undefined;
  }

  /** Uloží balíček: nová položka, nebo nová verze (replaceId / stejný název v režimu `version`). */
  async save(pkg: ClipPackage, input: SaveAtypInput): Promise<AtypEntry> {
    let name = clean(input.name);
    if (!name) throw new Error('Atyp v knihovně musí mít název');
    let id = this.newId();
    let version = 1;
    let category = clean(input.category) || defaultCategory(input.kind);
    const same = input.replaceId ? undefined : await this.sameName(name, input.kind);
    const replaceId = input.replaceId ?? (input.mode !== 'new' ? same?.id : undefined);
    if (replaceId) {
      const old = await this.read(replaceId);
      if (!old.ok) throw new Error(old.error);
      id = old.entry.id;
      version = old.entry.version + 1;
      category = clean(input.category) || old.entry.category;
    } else if (same) {
      name = freeName(
        (await this.list()).flatMap((r) => (r.broken === undefined ? [r.name] : [])),
        name,
      );
    }
    const savedAt = this.platform.now().toISOString();
    const e: AtypEntry = { id, name, kind: input.kind, category, version, savedAt, package: pkg };
    checkEntryPackage(e);
    await this.write(e);
    return e;
  }

  /**
   * Úprava knihovny (maketa bod 5): přejmenovat, přesunout, duplikovat, smazat, kategorie. Stejná funkce
   * jádra jako dotaz atypLibrary.manage; zapíše jen změněné soubory. Vrací novou položku u duplikátu.
   */
  async manage(op: AtypLibraryOp): Promise<AtypEntry | undefined> {
    const lib = { entries: await this.all(), categories: await this.categories() };
    const now = this.platform.now().toISOString();
    if (op.op === 'duplicate') {
      const e = duplicateEntry(lib, op.id, this.newId(), now);
      await this.write(e);
      return e;
    }
    const next = manageAtypLibrary(lib, op, { newId: this.newId, now });
    for (const e of next.entries) if (!lib.entries.includes(e)) await this.write(e);
    if (op.op === 'delete') await this.remove(op.id);
    if (next.categories !== lib.categories) await this.writeCategories(next.categories);
    return undefined;
  }

  /** Přejmenuje položku; verze se nemění (obsah zůstal). */
  async rename(id: string, name: string): Promise<void> {
    await this.manage({ op: 'rename', id, name });
  }

  /** Smaže položku podle id nebo názvu souboru (i poškozenou). */
  remove(idOrFile: string): Promise<void> {
    const own = idOrFile.endsWith(ATYP_FILE_EXTENSION);
    return this.platform.remove(own ? `${this.dir}/${idOrFile}` : this.path(idOrFile));
  }

  /** Text exportu: celá knihovna s kategoriemi, nebo jen položka `id` (poškozené se vynechají). */
  async exportText(id?: string): Promise<string> {
    const entries = (await this.all()).filter((e) => id === undefined || e.id === id);
    return serializeAtypLibrary(entries, id === undefined ? await this.categories() : []);
  }

  /** Knihovna i s položkami `extra`, které má jen projekt. */
  private async withExtra(extra: readonly AtypEntry[]) {
    return { entries: [...(await this.all()), ...extra], categories: await this.categories() };
  }

  /** Plán importu: řádky se stavem nová / novější / stejná / starší a výchozí volbou (maketa bod 6). */
  async importPlan(
    text: string,
    extra: readonly AtypEntry[] = [],
  ): Promise<{ rows: ImportRow[]; broken: readonly string[] }> {
    const file = parseAtypLibrary(text);
    const lib = await this.withExtra(extra);
    return { rows: importPlan(lib, file.entries), broken: file.broken };
  }

  /** Nečitelný soubor na místě položky `id` odloží vedle; vrátí jeho nový název (null = nebylo co). */
  private async keepBroken(id: string): Promise<string | null> {
    if (!(await this.platform.exists(this.path(id))) || (await this.read(id)).ok) return null;
    const text = await this.platform.readText(this.path(id));
    let n = 1;
    const file = () => `${safe(id)}${KEPT}-${n}${ATYP_FILE_EXTENSION}`;
    while (await this.platform.exists(`${this.dir}/${file()}`)) n++;
    await this.platform.writeTextAtomic(`${this.dir}/${file()}`, text);
    return file();
  }

  /** Import podle voleb Nahradit / Ponechat obě / Přeskočit (chybí = výchozí volba plánu). */
  async importText(
    text: string,
    picks: Readonly<Record<string, ImportPick>> = {},
    extra: readonly AtypEntry[] = [],
  ): Promise<AtypImportResult> {
    const file = parseAtypLibrary(text);
    const lib = await this.withExtra(extra);
    const r = applyImport(lib, file.entries, picks, this.newId, file.categories);
    // Zálohy napřed: když se některá nepovede, import nic nepřepíše.
    const kept: string[] = [];
    for (const id of new Set(r.written.map((e) => e.id))) {
      const file = await this.keepBroken(id);
      if (file) kept.push(file);
    }
    for (const e of r.written) await this.write(e);
    if (r.library.categories.length !== lib.categories.length)
      await this.writeCategories(r.library.categories);
    const counts = { added: r.added, updated: r.replaced, skipped: r.skipped };
    return { ...counts, broken: file.broken, kept, written: r.written };
  }
}

/** Název souboru exportu („Moje atypy.json“). */
export const atypLibraryFileName = (name: string) =>
  `${safe(name).trim() || 'moje-atypy'}${ATYP_FILE_EXTENSION}`;
