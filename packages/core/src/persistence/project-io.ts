// Otevřít / Uložit / Uložit jako přes platformu (sekce 17): ruční uložení zapíše soubor a v úložišti vytvoří
// datovanou verzi („Projekt_2026-11-21_0915.bim“); otevření projde migracemi nad kopií a původní text souboru
// zůstane jako jedna z verzí. Soubor se přepíše jen novým uložením, nikdy při otevření.
import type { IntegrityIssue } from '../integrity/types.ts';
import type { Model } from '../model/types.ts';
import { textStamp } from '../standards/fingerprint.ts';
import type { ArchiveMeta } from './archive.ts';
import { backups, overwrite, type FileChanged } from './overwrite-file.ts';
import { PROJECT_EXTENSION, parseProject, serializeProject, versionedFileName } from './project-file.ts';
import { isNewer, type ProjectArchive } from './project-archive.ts';
import type { FileRef, ProjectPlatform } from './project-files.ts';
import { asCopy, copiedFrom } from './project-copy.ts';

export type OpenFileResult =
  | {
      readonly ok: true;
      readonly model: Model;
      readonly ref: FileRef;
      readonly migratedFrom?: number | undefined;
      /** Porušení celistvosti nalezená při načtení (revize 02-1); soubor se i tak otevře. */
      readonly issues: readonly IntegrityIssue[];
      /** Soubor je kopie projektu, který v prohlížeči patří tomuto souboru; dostal nové id (revize 02-3). */
      readonly copyOf?: string;
      /** Projekt je otevřený v jiné kartě: tohle je samostatná kopie bez souboru, `ref` je jen původ (RD-26). */
      readonly elsewhere?: true;
      /** Neuložená práce z prohlížeče zůstala mezi verzemi natrvalo (RD-27). */
      readonly keptWork?: true;
    }
  /** `work` = místo souboru si uživatel vybral neuloženou práci z prohlížeče (klíč projektu, RD-27). */
  | { readonly ok: false; readonly cancelled: true; readonly work?: string }
  | { readonly ok: false; readonly cancelled: false; readonly error: string };

/** Na co se Otevřít ptá, než soubor převezme (karty prohlížeče a otázky zná jen aplikace). */
export interface OpenChecks {
  /** Je projekt otevřený jinde (jiná karta)? Pak se soubor otevře jako samostatná kopie (RD-26). */
  readonly elsewhere?: (projectId: string) => Promise<boolean>;
  /** V prohlížeči je práce na projektu, která v souboru není (RD-27). */
  readonly unsaved?: (meta: ArchiveMeta) => Promise<'work' | 'file' | 'cancel'>;
}

export type SaveFileResult =
  | {
      readonly ok: true;
      readonly ref: FileRef;
      /** Název datované verze v úložišti. */
      readonly label: string;
      /** Soubor je uložený, ale datovaná verze v úložišti ne (např. málo místa). */
      readonly warning?: string;
      /** Soubor byl ze staršího formátu; jeho původní podoba je v záloze tohoto jména. */
      readonly backup?: string;
    }
  | FileChanged
  | { readonly ok: false; readonly cancelled: true }
  | { readonly ok: false; readonly cancelled: false; readonly error: string };

/** Bezpečný název souboru z názvu projektu. */
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'projekt';

/** Název souboru bez přípony. */
export const baseOfFile = (name: string) =>
  name.toLowerCase().endsWith(PROJECT_EXTENSION) ? name.slice(0, -PROJECT_EXTENSION.length) : name;

/** Popis verze s prací, kterou uživatel při otevření souboru odložil (RD-27). */
export const UNSAVED_WORK = 'neuložená práce před otevřením souboru';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function openProjectFile(
  platform: ProjectPlatform,
  archive: ProjectArchive,
  checks: OpenChecks = {},
): Promise<OpenFileResult> {
  let picked: Awaited<ReturnType<ProjectPlatform['files']['open']>>;
  try {
    picked = await platform.files.open();
  } catch (e) {
    return { ok: false, cancelled: false, error: `Soubor se nepodařilo přečíst: ${why(e)}` };
  }
  if (!picked) return { ok: false, cancelled: true };
  const r = parseProject(picked.text);
  if (!r.ok) return { ok: false, cancelled: false, error: `${picked.ref.name}: ${r.error}` };
  const key = r.model.project.id;
  const copyOf = await copiedFrom(archive, key, picked.ref.name);
  const elsewhere = !copyOf && !!(await checks.elsewhere?.(key));
  let keptWork = false;
  if (!copyOf && !elsewhere) {
    const answer = await askUnsaved(platform, archive, checks, key, picked.ref);
    if (answer === 'work') return { ok: false, cancelled: true, work: key };
    if (answer === 'cancel') return { ok: false, cancelled: true };
    if (typeof answer === 'object')
      return {
        ok: false,
        cancelled: false,
        error: `Soubor se neotevřel, neuloženou práci se nepodařilo odložit do verzí: ${answer.error}`,
      };
    keptWork = answer === 'kept';
  }
  const ref: FileRef = { ...picked.ref, stamp: textStamp(picked.text) };
  const { model, text } =
    copyOf || elsewhere ? asCopy(r.model, picked.text) : { model: r.model, text: picked.text };
  // Původní text souboru jako verze (u staršího schématu „původní“); chyba úložiště otevření nebrání.
  const kind = r.migratedFrom === undefined ? 'opened' : 'original';
  const fileName = elsewhere ? undefined : ref.name;
  await archive
    .save({ model, kind, dirty: false, text, fileName, schemaVersion: r.migratedFrom })
    .catch(() => undefined);
  if (!elsewhere) await platform.files.remember(model.project.id, ref).catch(() => undefined);
  const base = { ok: true as const, model, ref, migratedFrom: r.migratedFrom, issues: r.issues };
  return {
    ...base,
    ...(copyOf ? { copyOf } : {}),
    ...(elsewhere ? { elsewhere } : {}),
    ...(keptWork ? { keptWork } : {}),
  };
}

/**
 * V prohlížeči je na projektu práce neuložená do souboru: otevření souboru by nabídku obnovy zrušilo, proto se
 * nejdřív zeptá (RD-27). Vybere-li uživatel práci, zapamatuje se vybraný soubor s otiskem, ze kterého práce
 * vyšla – liší-li se soubor od něj, Uložit se zeptá (RD-25). `kept` = otevřít soubor, práce je odložená.
 */
async function askUnsaved(
  platform: ProjectPlatform,
  archive: ProjectArchive,
  checks: OpenChecks,
  key: string,
  ref: FileRef,
): Promise<'work' | 'file' | 'kept' | 'cancel' | { readonly error: string }> {
  const meta = await archive.store.getMeta(key).catch(() => undefined);
  if (!checks.unsaved || !meta?.dirty || meta.head === null) return 'file';
  const answer = await checks.unsaved(meta);
  if (answer === 'file') return keepWork(archive, key);
  if (answer !== 'work') return answer;
  const known = await platform.files.recall(key).catch(() => undefined);
  await platform.files.remember(key, { ...ref, stamp: known?.stamp }).catch(() => undefined);
  return answer;
}

/** Odložená práce zůstane mezi verzemi natrvalo: průběžné verze by další ukládání časem vytlačilo. */
async function keepWork(archive: ProjectArchive, key: string) {
  // Práci z novějšího programu tenhle neotevře, odloží se ale také (otevře ji zase novější).
  const head = (await archive.store.getMeta(key))?.head;
  const newer = (await archive.versions(key)).find((v) => v.id === head && isNewer(v));
  if (newer) {
    const r = await archive.keepVersion(newer.id, UNSAVED_WORK);
    return r.ok ? 'kept' : { error: r.error };
  }
  const work = await archive.loadLatest(key);
  // Žádná verze nejde přečíst: není co odložit, soubor se otevřít smí.
  if (!work.ok) return 'file';
  const r = await archive.keepVersion(work.version.id, UNSAVED_WORK);
  return r.ok ? 'kept' : { error: r.error };
}

export interface SaveFileOptions {
  readonly ref?: FileRef | undefined;
  readonly as?: boolean;
  readonly overwrite?: boolean;
  readonly suggested?: string | undefined;
  readonly sample?: string | undefined;
}

/**
 * Uloží projekt do souboru: `ref` = Uložit (přepsat), bez něj nebo `as` = Uložit jako. Soubor, který mezitím
 * změnil někdo jiný, přepíše jen s `overwrite` (RD-25). `suggested` = navržený název bez přípony.
 */
export async function saveProjectFile(
  platform: ProjectPlatform,
  archive: ProjectArchive,
  model: Model,
  opts: SaveFileOptions = {},
): Promise<SaveFileResult> {
  let ref: FileRef | null;
  let text: string;
  try {
    text = serializeProject(model);
  } catch (e) {
    return { ok: false, cancelled: false, error: why(e) };
  }
  const { made, keep } = backups(platform, archive, model.project.id);
  const name = `${safeFileName(opts.suggested ?? model.project.name)}${PROJECT_EXTENSION}`;
  try {
    const target = opts.as ? undefined : opts.ref;
    if (target) {
      const r = await overwrite(platform, target, text, !!opts.overwrite, keep);
      if (!('ref' in r)) return r;
      ref = r.ref;
    } else ref = await platform.files.saveAs(name, text, keep, opts.ref);
  } catch (e) {
    return { ok: false, cancelled: false, error: `Soubor se nepodařilo uložit: ${why(e)}` };
  }
  if (!ref) return { ok: false, cancelled: true };
  ref = { ...ref, stamp: textStamp(text) };
  await platform.files.remember(model.project.id, ref).catch(() => undefined);
  const label = versionedFileName(baseOfFile(ref.name), platform.now());
  const v = await archive
    .save({ model, kind: 'manual', dirty: false, text, fileName: ref.name, label, sample: opts.sample })
    .catch((e: unknown) => ({ ok: false as const, error: why(e), quota: false }));
  return {
    ok: true,
    ref,
    label,
    ...(v.ok ? {} : { warning: v.error }),
    ...(made.name ? { backup: made.name } : {}),
  };
}

export type LoadTextResult =
  | {
      readonly ok: true;
      readonly model: Model;
      readonly migratedFrom?: number | undefined;
      readonly issues: readonly IntegrityIssue[];
    }
  | { readonly ok: false; readonly error: string };

/**
 * Načtení textu souboru, který uložil most k AI (navrh-most-nazivo, načtení po project_save): stejné čtení
 * a verze v úložišti jako Otevřít, jen bez dialogu a bez kontroly kopie – jde o týž projekt (týž GlobalId).
 */
export async function loadProjectText(
  archive: ProjectArchive,
  text: string,
  fileName: string,
): Promise<LoadTextResult> {
  const r = parseProject(text);
  if (!r.ok) return { ok: false, error: `${fileName}: ${r.error}` };
  const kind = r.migratedFrom === undefined ? 'opened' : 'original';
  await archive
    .save({ model: r.model, kind, dirty: false, text, fileName, schemaVersion: r.migratedFrom })
    .catch(() => undefined);
  return { ok: true, model: r.model, migratedFrom: r.migratedFrom, issues: r.issues };
}
