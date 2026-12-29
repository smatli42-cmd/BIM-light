// Verze projektu v úložišti (sekce 17a): atomický zápis (nová verze vedle staré, ověření přečtením zpět,
// teprve pak přepnutí ukazatele), posledních N průběžných verzí, při poškozené poslední verzi předchozí,
// hlídání místa a trvalé úložiště. Ruční (datované) verze se nemažou.
import type { IntegrityIssue } from '../integrity/types.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { textStamp } from '../standards/fingerprint.ts';
import {
  isQuotaError,
  type ArchiveMeta,
  type ArchiveStore,
  type ArchiveVersionInfo,
  type VersionKind,
} from './archive.ts';
import { joinImages, lostImages, pruneImages, putImages, splitImages } from './archive-images.ts';
import { parseProject, serializeProject } from './project-file.ts';

/** Kolik průběžných verzí se drží (sekce 17a: výchozí 20). */
export const AUTO_VERSIONS = 20;
/** Kolik průběžných verzí zůstane, když se kvůli místu uklízí před zápisem (revize 02-5). */
export const MIN_AUTO_VERSIONS = 3;

export interface SaveVersionInput {
  readonly model: Model;
  readonly kind: VersionKind;
  /** Změny neuložené do souboru (obnova po pádu). */
  readonly dirty: boolean;
  /** Text verze; bez něj se model serializuje (u otevřeného souboru se drží původní text). */
  readonly text?: string | undefined;
  readonly fileName?: string | undefined;
  readonly sample?: string | undefined;
  readonly label?: string | undefined;
  /** Verze schématu textu, když se liší od modelu (původní text před migrací). */
  readonly schemaVersion?: number | undefined;
}

export type SaveVersionResult =
  /** `label` = název verze; u uložení beze změny té dosavadní. */
  | { readonly ok: true; readonly versionId: string; readonly label?: string | undefined }
  | { readonly ok: false; readonly error: string; readonly quota: boolean };

export type LoadVersionResult =
  | {
      readonly ok: true;
      readonly model: Model;
      readonly version: ArchiveVersionInfo;
      /** Otevřela se starší verze, protože novější byly poškozené. */
      readonly fallback: boolean;
      /** Poslední verzi uložil novější program a tenhle ji neotevře; zůstala v úložišti (návrat k minulému vydání). */
      readonly newer?: true;
      readonly migratedFrom?: number | undefined;
      /** Porušení celistvosti nalezená při načtení (revize 02-1); verze se i tak otevře. */
      readonly issues: readonly IntegrityIssue[];
    }
  | { readonly ok: false; readonly error: string };

const newest = (a: ArchiveVersionInfo, b: ArchiveVersionInfo) =>
  b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/** Verzi uložil novější program, tenhle ji neotevře. */
export const isNewer = (v: ArchiveVersionInfo) => v.schemaVersion > SCHEMA_VERSION;

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class ProjectArchive {
  private seq = 0;
  private persistAsked = false;
  /** Výsledek žádosti o trvalé úložiště (undefined = ještě se nežádalo). */
  persisted: boolean | undefined;

  constructor(
    readonly store: ArchiveStore,
    private readonly now: () => Date,
    readonly keep = AUTO_VERSIONS,
  ) {}

  /** Projekty v úložišti od naposledy změněného. */
  async projects(): Promise<ArchiveMeta[]> {
    return (await this.store.listMeta()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** Projekty s neuloženou prací (nabídka obnovy po pádu), od nejnovějšího. */
  async recoverable(): Promise<ArchiveMeta[]> {
    return (await this.projects()).filter((m) => m.dirty && m.head !== null && m.postponed !== m.head);
  }

  /** Verze projektu od nejnovější. */
  async versions(key: string): Promise<ArchiveVersionInfo[]> {
    return (await this.store.listVersions(key)).sort(newest);
  }

  /** Zápisy verzí jdou jeden po druhém v pořadí volání (průběžné × ruční uložení, revize 05-4). */
  private queue: Promise<unknown> = Promise.resolve();

  /** Uloží novou verzi atomicky; při chybě zůstane ukazatel na staré dobré verzi. */
  save(input: SaveVersionInput): Promise<SaveVersionResult> {
    const run = () => this.saveNow(input);
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** Je místo na text? Když ne, uklidí starší průběžné verze projektu a zeptá se znovu (revize 02-5). */
  private async hasRoom(key: string, size: number): Promise<boolean> {
    const short = async () => {
      const space = await this.store.estimate().catch(() => undefined);
      return !!space && space.quota - space.usage < size * 2;
    };
    if (!(await short())) return true;
    await this.prune(key, MIN_AUTO_VERSIONS).catch(() => 0);
    return !(await short());
  }

  private async saveNow(input: SaveVersionInput): Promise<SaveVersionResult> {
    let text: string;
    let stamp: string;
    let images: ReadonlyMap<string, string>;
    try {
      const full = input.text ?? serializeProject(input.model);
      stamp = textStamp(full);
      ({ text, images } = splitImages(this.store, input.model, full));
    } catch (e) {
      return { ok: false, quota: false, error: why(e) };
    }
    const key = input.model.project.id;
    const same = await this.sameManual(input, text).catch(() => undefined);
    if (same) return same;
    if (!(await this.hasRoom(key, text.length)))
      return { ok: false, quota: true, error: 'V úložišti prohlížeče dochází místo' };
    await this.askPersist();
    const at = this.now();
    const id = `${key}:${at.getTime()}:${String(++this.seq).padStart(6, '0')}`;
    const version = {
      id,
      key,
      createdAt: at.toISOString(),
      kind: input.kind,
      schemaVersion: input.schemaVersion ?? input.model.schemaVersion,
      size: text.length,
      stamp,
      text,
      ...(input.label ? { label: input.label } : {}),
      ...(images.size ? { images: [...images.keys()] } : {}),
    };
    try {
      if (this.store.images) await putImages(this.store.images, key, images);
      await this.store.putVersion(version);
      const back = await this.store.getVersion(id);
      if (back?.text !== text) throw new Error('verze se po zápisu nepřečetla stejná');
    } catch (e) {
      await this.store.removeVersion(id).catch(() => undefined);
      return { ok: false, quota: isQuotaError(e), error: `Uložení do prohlížeče selhalo: ${why(e)}` };
    }
    try {
      await this.pointTo(key, id, version.createdAt, input);
    } catch (e) {
      // Ukazatel zůstal na staré dobré verzi; nová verze bez ukazatele se smaže (revize 02-6).
      await this.store.removeVersion(id).catch(() => undefined);
      return { ok: false, quota: isQuotaError(e), error: `Uložení do prohlížeče selhalo: ${why(e)}` };
    }
    // Chyba úklidu starých verzí uložení nezmaří; uklidí se příště.
    await this.prune(key, this.keep).catch(() => 0);
    // Jiná karta mohla snímek uklidit dřív, než verze začala platit: chybí-li, zapíše se znovu.
    if (this.store.images) await putImages(this.store.images, key, images).catch(() => undefined);
    return { ok: true, versionId: id, label: input.label };
  }

  /**
   * Ruční uložení beze změny: poslední verze je už ruční se stejným obsahem i souborem, další by seznam jen plnila.
   * Obsah se porovná s tím, co v úložišti opravdu je, takže poškozená verze se uloží znovu.
   */
  private async sameManual(input: SaveVersionInput, text: string): Promise<SaveVersionResult | undefined> {
    if (input.kind !== 'manual') return undefined;
    const key = input.model.project.id;
    const meta = await this.store.getMeta(key);
    const head = meta?.head ? await this.store.getVersion(meta.head) : undefined;
    if (!head || head.kind !== 'manual' || head.text !== text || meta?.fileName !== input.fileName)
      return undefined;
    await this.pointTo(key, head.id, this.now().toISOString(), input);
    return { ok: true, versionId: head.id, label: head.label };
  }

  /** Přepne ukazatel projektu na novou verzi (záznam projektu v úložišti). */
  private async pointTo(key: string, id: string, at: string, input: SaveVersionInput) {
    const prev = await this.store.getMeta(key);
    const fileName = input.fileName ?? prev?.fileName;
    const sample = input.sample ?? prev?.sample;
    await this.store.putMeta({
      key,
      name: input.model.project.name,
      head: id,
      updatedAt: at,
      dirty: input.dirty,
      ...(fileName ? { fileName } : {}),
      ...(sample ? { sample } : {}),
    });
  }

  /**
   * Smaže starší průběžné verze nad `keep`; ruční a původní (sekce 17a) verze a ukazatel zůstanou, stejně tak verze
   * z novějšího programu (otevře je zase on).
   */
  async prune(key: string, keep: number): Promise<number> {
    const head = (await this.store.getMeta(key))?.head;
    const autos = (await this.versions(key)).filter(
      (v) => v.kind !== 'manual' && v.kind !== 'original' && v.id !== head && !isNewer(v),
    );
    const drop = autos.slice(Math.max(0, keep - 1));
    for (const v of drop) await this.store.removeVersion(v.id);
    if (drop.length) await pruneImages(this.store, key);
    return drop.length;
  }

  /** Otevře poslední verzi; poškozená → předchozí (hláška řekne, která verze se otevřela). */
  async loadLatest(key: string): Promise<LoadVersionResult> {
    const head = (await this.store.getMeta(key))?.head;
    const all = await this.versions(key);
    const order = [...all.filter((v) => v.id === head), ...all.filter((v) => v.id !== head)];
    for (const v of order) {
      const r = await this.load(v.id);
      if (r.ok)
        return {
          ...r,
          fallback: v.id !== head,
          ...(order.some((x) => x.id === head && isNewer(x)) && { newer: true }),
        };
    }
    if (order.some(isNewer))
      return { ok: false, error: 'Projekt v prohlížeči je z novější verze programu, otevřete ho v ní' };
    return { ok: false, error: 'V prohlížeči není žádná čitelná verze projektu' };
  }

  /** Otevře konkrétní verzi (projde migracemi nad kopií; uložený text se nemění). */
  async load(id: string): Promise<LoadVersionResult> {
    const v = await this.store.getVersion(id).catch(() => undefined);
    if (!v) return { ok: false, error: 'Verze neexistuje' };
    const full = await joinImages(this.store, v.text, v.images);
    const r = parseProject(full.text);
    if (!r.ok) return r;
    const { text: _text, ...version } = v;
    return {
      ok: true,
      model: r.model,
      version,
      fallback: false,
      migratedFrom: r.migratedFrom,
      issues: [...lostImages(full.lost), ...r.issues],
    };
  }

  /** Odloží nabídku obnovy: práce zůstává neuložená (Otevřít se na ni zeptá), další změna ji nabídne znovu. */
  async postpone(key: string) {
    const m = await this.store.getMeta(key);
    if (m?.head) await this.store.putMeta({ ...m, postponed: m.head });
  }

  /** Nechá verzi natrvalo (jako ruční) pod názvem `label`; nezabere další místo. */
  async keepVersion(id: string, label: string): Promise<SaveVersionResult> {
    try {
      const v = await this.store.getVersion(id);
      if (!v) return { ok: false, quota: false, error: 'Verze neexistuje' };
      if (v.kind !== 'manual') await this.store.putVersion({ ...v, kind: 'manual', label });
      return { ok: true, versionId: id };
    } catch (e) {
      return { ok: false, quota: isQuotaError(e), error: why(e) };
    }
  }

  /** Původní text souboru před převodem natrvalo mezi verze (ukazatel se nemění); je-li tam už, nic. Chybu vyhodí. */
  async keepOriginal(key: string, label: string, text: string, schemaVersion: number): Promise<void> {
    for (const v of await this.versions(key)) {
      if (v.kind !== 'original' || v.schemaVersion !== schemaVersion) continue;
      const same = await this.store.getVersion(v.id);
      if (same && (await joinImages(this.store, same.text, same.images)).text === text) return;
    }
    const at = this.now();
    const id = `${key}:${at.getTime()}:${String(++this.seq).padStart(6, '0')}`;
    const base = { id, key, createdAt: at.toISOString(), kind: 'original' as const, label };
    await this.store.putVersion({ ...base, schemaVersion, size: text.length, stamp: textStamp(text), text });
    if ((await this.store.getVersion(id))?.text !== text) throw new Error('verze se nepřečetla stejná');
  }

  /** Označí projekt jako uložený / neuložený do souboru (bez nové verze). */
  async setDirty(key: string, dirty: boolean) {
    const m = await this.store.getMeta(key);
    if (m && m.dirty !== dirty) await this.store.putMeta({ ...m, dirty });
  }

  private async askPersist() {
    if (this.persistAsked) return;
    this.persistAsked = true;
    this.persisted = await this.store.persist().catch(() => false);
  }
}
