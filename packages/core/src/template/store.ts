// Šablony uložené přes Platform (základ 13, návrh šablon a pohledů 4.3): složka `sablony/`, soubor
// `<id>.bimtpl`. Rozhraní Platform se nemění (list, readText, writeTextAtomic, remove). Nečitelný soubor se
// v seznamu ukáže jako poškozený, nic se nesmaže ani nepřepíše (základ 35).
import { createGlobalId } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Platform } from '../persistence/platform.ts';
import { parseTemplate, peekTemplate, serializeTemplate, type TemplateLoad } from './file.ts';
import { TEMPLATE_DIR, TEMPLATE_EXTENSION, type Template, type TemplateMeta } from './types.ts';

export type StoredTemplate =
  | (TemplateMeta & { readonly file: string; readonly schemaVersion: number; readonly broken?: undefined })
  | { readonly file: string; readonly broken: string };

export interface SaveTemplateInput {
  readonly name: string;
  readonly description?: string;
  /** Přepsat šablonu s tímto id (nová verze); chybí = nová šablona. */
  readonly replaceId?: string;
}

export class TemplateStore {
  constructor(
    private readonly platform: Platform,
    private readonly dir = TEMPLATE_DIR,
    private readonly newId: () => string = () => createGlobalId(),
  ) {}

  private path(id: string) {
    return `${this.dir}/${id.replace(/[\\/:*?"<>|]+/g, '_')}${TEMPLATE_EXTENSION}`;
  }

  /** Soubor šablony: `<id>.bimtpl`, jinak soubor s tímto id uvnitř (stažený z webu se jmenuje podle šablony, RD-10). */
  private async fileOf(id: string): Promise<string> {
    const own = this.path(id);
    if (await this.platform.exists(own)) return own;
    const hit = (await this.list()).find((t) => 'id' in t && t.id === id);
    return hit ? `${this.dir}/${hit.file}` : own;
  }

  /** Uložené šablony podle názvu; poškozené soubory na konci s důvodem. */
  async list(): Promise<StoredTemplate[]> {
    const files = (await this.platform.list(this.dir)).filter((f) => f.endsWith(TEMPLATE_EXTENSION));
    const out: StoredTemplate[] = [];
    for (const file of files) {
      const text = await this.platform.readText(`${this.dir}/${file}`).catch(() => null);
      const meta = text === null ? null : peekTemplate(text);
      out.push(meta ? { ...meta, file } : { file, broken: 'Soubor není čitelná šablona BIM-light' });
    }
    const key = (t: StoredTemplate) => ('name' in t ? `0${t.name}` : `1${t.file}`);
    return out.sort((a, b) => key(a).localeCompare(key(b), 'cs'));
  }

  /** Šablona podle id (projde migracemi). */
  async read(id: string): Promise<TemplateLoad> {
    const path = await this.fileOf(id);
    if (!(await this.platform.exists(path))) return { ok: false, error: `Šablona ${id} neexistuje` };
    return parseTemplate(await this.platform.readText(path));
  }

  /** Uloží model šablony; přepsání stejného id zvýší verzi (návrh 4.3). */
  async save(project: Model, input: SaveTemplateInput): Promise<Template> {
    const name = input.name.trim();
    if (!name) throw new Error('Šablona musí mít název');
    let version = 1;
    let id = this.newId();
    if (input.replaceId) {
      const old = await this.read(input.replaceId);
      if (!old.ok) throw new Error(old.error);
      id = old.template.id;
      version = old.template.version + 1;
    }
    const t: Template = {
      id,
      name,
      description: input.description?.trim() ?? '',
      version,
      savedAt: this.platform.now().toISOString(),
      project,
    };
    await this.platform.writeTextAtomic(await this.fileOf(id), serializeTemplate(t));
    return t;
  }

  /** Nahraje šablonu ze souboru (Šablony… › Nahrát); stejné id přepíše jen novější nebo stejnou verzi. */
  async importText(text: string): Promise<TemplateLoad> {
    const r = parseTemplate(text);
    if (!r.ok) return r;
    const old = await this.read(r.template.id);
    if (!old.ok && (await this.platform.exists(this.path(r.template.id))))
      return { ok: false, error: `${old.error} – poškozený soubor se stejným id nejdřív smaž (Šablony…)` };
    if (old.ok && old.template.version > r.template.version)
      return {
        ok: false,
        error: `Máte novější verzi šablony „${old.template.name}“ (${old.template.version})`,
      };
    await this.platform.writeTextAtomic(await this.fileOf(r.template.id), serializeTemplate(r.template));
    return r;
  }

  /** Přejmenuje (a popíše) šablonu; verze se nemění (obsah zůstal). */
  async rename(id: string, name: string, description?: string): Promise<Template> {
    const r = await this.read(id);
    if (!r.ok) throw new Error(r.error);
    if (!name.trim()) throw new Error('Šablona musí mít název');
    const t = { ...r.template, name: name.trim(), description: description ?? r.template.description };
    await this.platform.writeTextAtomic(await this.fileOf(id), serializeTemplate(t));
    return t;
  }

  /** Text souboru ke stažení (beze změny verze). */
  async exportText(id: string): Promise<string> {
    const r = await this.read(id);
    if (!r.ok) throw new Error(r.error);
    return serializeTemplate(r.template);
  }

  async remove(idOrFile: string): Promise<void> {
    const byName = idOrFile.endsWith(TEMPLATE_EXTENSION);
    const file = byName ? `${this.dir}/${idOrFile}` : await this.fileOf(idOrFile);
    return this.platform.remove(file);
  }
}

/** Název souboru ke stažení („Kancelář 2027.bimtpl“). */
export const templateFileName = (name: string) =>
  `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'sablona'}${TEMPLATE_EXTENSION}`;
