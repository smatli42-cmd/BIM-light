// Soubor otevřeného projektu změněný někým jiným (jiný počítač přes OneDrive, jiná karta, AI přes most): pozná se
// průběžně, ne až při Uložit (docs/STAV-ukladani.md 38). Zjišťování se nikdy neptá na povolení a co neví, nehlásí.
import type { IntegrityIssue } from '../integrity/types.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { textStamp } from '../standards/fingerprint.ts';
import { parseProject, projectSchema } from './project-file.ts';
import type { ProjectArchive } from './project-archive.ts';
import type { FileRef, FileSeen, ProjectFiles, ProjectPlatform } from './project-files.ts';
import { asCopy } from './project-copy.ts';
import { keepWork } from './project-io.ts';

/** Obsah souboru se liší od toho, co program naposledy přečetl nebo zapsal. */
export interface ForeignChange {
  /** Otisk nového obsahu: podle něj se pozná další změna. */
  readonly stamp: string;
  readonly at: Date;
  /** Uložila ho novější verze programu, tahle ho neotevře. */
  readonly newer: boolean;
}

/**
 * Porovná soubor s otiskem v `ref`. Obsah se čte, jen když se datum nebo velikost liší od `seen`. `change` null =
 * soubor je stejný; undefined = nic nového, nebo se to teď nedá zjistit (smazaný, stahuje se, bez povolení).
 */
export async function checkFile(
  files: ProjectFiles,
  ref: FileRef,
  seen?: FileSeen,
): Promise<{ readonly seen: FileSeen; readonly change: ForeignChange | null } | undefined> {
  if (ref.stamp === undefined) return undefined;
  const now = await files.peek?.(ref).catch(() => undefined);
  if (!now || (now.at === seen?.at && now.size === seen.size)) return undefined;
  const text = await now.text().catch(() => undefined);
  if (text === undefined) return undefined;
  const result = { at: now.at, size: now.size };
  const stamp = textStamp(text);
  if (stamp === ref.stamp) return { seen: result, change: null };
  const schema = projectSchema(text);
  // Nedopsaný nebo nedostažený soubor: zkusí se zase příště.
  if (schema === undefined) return undefined;
  return { seen: result, change: { stamp, at: new Date(now.at), newer: schema > SCHEMA_VERSION } };
}

export interface LoadedFile {
  readonly ok: true;
  readonly model: Model;
  readonly ref: FileRef;
  readonly text: string;
  readonly migratedFrom?: number | undefined;
  readonly issues: readonly IntegrityIssue[];
}

/** Přečte novou verzi souboru; projekt si nechá klíč `key` (kopie má v prohlížeči jiný než v souboru). */
export async function readChangedFile(
  files: ProjectFiles,
  ref: FileRef,
  key: string,
): Promise<LoadedFile | { readonly ok: false; readonly error: string }> {
  const text = await (await files.peek?.(ref).catch(() => undefined))?.text().catch(() => undefined);
  if (text === undefined)
    return { ok: false, error: `Soubor ${ref.name} teď nejde přečíst. Zkus to za chvíli.` };
  const r = parseProject(text);
  if (!r.ok) return { ok: false, error: `${ref.name}: ${r.error}` };
  const own = r.model.project.id === key ? { model: r.model, text } : asCopy(r.model, text, () => key);
  const { migratedFrom, issues } = r;
  return { ok: true, ...own, ref: { ...ref, stamp: textStamp(text) }, migratedFrom, issues };
}

/** Neuložená práce zůstane mezi verzemi v prohlížeči natrvalo; vrací, proč se to nepovedlo. */
export async function keepUnsaved(archive: ProjectArchive, key: string): Promise<string | undefined> {
  try {
    const r = await keepWork(archive, key);
    if (r === 'kept') return undefined;
    return r === 'file' ? 'v prohlížeči není žádná čitelná verze' : r.error;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * Otevřená nová verze platí i pro prohlížeč: verze „otevřená“ a otisk souboru. Nejde-li verze zapsat, zůstane i starý
 * otisk (vrací false): po obnovení stránky se otevře stará práce a Uložit se před přepsáním souboru zase zeptá.
 */
export async function adoptFile(
  platform: ProjectPlatform,
  archive: ProjectArchive,
  f: LoadedFile,
): Promise<boolean> {
  const { model, text, ref, migratedFrom } = f;
  const kind = migratedFrom === undefined ? 'opened' : 'original';
  const saved = await archive
    .save({ model, kind, dirty: false, text, fileName: ref.name, schemaVersion: migratedFrom })
    .catch(() => undefined);
  if (!saved?.ok) return false;
  await platform.files.remember(model.project.id, ref).catch(() => undefined);
  return true;
}
