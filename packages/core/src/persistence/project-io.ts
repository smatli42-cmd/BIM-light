// Otevřít / Uložit / Uložit jako přes platformu (sekce 17): ruční uložení zapíše soubor a v úložišti vytvoří
// datovanou verzi („Projekt_2026-11-21_0915.bim“); otevření projde migracemi nad kopií a původní text souboru
// zůstane jako jedna z verzí. Soubor se přepíše jen novým uložením, nikdy při otevření.
import type { IntegrityIssue } from '../integrity/types.ts';
import type { Model } from '../model/types.ts';
import { PROJECT_EXTENSION, parseProject, serializeProject, versionedFileName } from './project-file.ts';
import type { ProjectArchive } from './project-archive.ts';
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
    }
  | { readonly ok: false; readonly cancelled: true }
  | { readonly ok: false; readonly cancelled: false; readonly error: string };

export type SaveFileResult =
  | {
      readonly ok: true;
      readonly ref: FileRef;
      /** Název datované verze v úložišti. */
      readonly label: string;
      /** Soubor je uložený, ale datovaná verze v úložišti ne (např. málo místa). */
      readonly warning?: string;
    }
  | { readonly ok: false; readonly cancelled: true }
  | { readonly ok: false; readonly cancelled: false; readonly error: string };

/** Bezpečný název souboru z názvu projektu. */
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'projekt';

/** Název souboru bez přípony. */
export const baseOfFile = (name: string) =>
  name.toLowerCase().endsWith(PROJECT_EXTENSION) ? name.slice(0, -PROJECT_EXTENSION.length) : name;

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function openProjectFile(
  platform: ProjectPlatform,
  archive: ProjectArchive,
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
  const copyOf = await copiedFrom(archive, r.model.project.id, picked.ref.name);
  const { model, text } = copyOf ? asCopy(r.model, picked.text) : { model: r.model, text: picked.text };
  // Původní text souboru jako verze (u staršího schématu „původní“); chyba úložiště otevření nebrání.
  const kind = r.migratedFrom === undefined ? 'opened' : 'original';
  await archive
    .save({ model, kind, dirty: false, text, fileName: picked.ref.name, schemaVersion: r.migratedFrom })
    .catch(() => undefined);
  await platform.files.remember(model.project.id, picked.ref).catch(() => undefined);
  const base = { ok: true as const, model, ref: picked.ref, migratedFrom: r.migratedFrom, issues: r.issues };
  return copyOf ? { ...base, copyOf } : base;
}

/** Uloží projekt do souboru: `ref` = Uložit (přepsat), bez něj nebo `as` = Uložit jako. */
export async function saveProjectFile(
  platform: ProjectPlatform,
  archive: ProjectArchive,
  model: Model,
  opts: { ref?: FileRef | undefined; as?: boolean; sample?: string | undefined } = {},
): Promise<SaveFileResult> {
  let ref: FileRef | null;
  let text: string;
  try {
    text = serializeProject(model);
  } catch (e) {
    return { ok: false, cancelled: false, error: why(e) };
  }
  try {
    ref =
      opts.ref && !opts.as
        ? await platform.files.save(opts.ref, text)
        : await platform.files.saveAs(`${safeFileName(model.project.name)}${PROJECT_EXTENSION}`, text);
  } catch (e) {
    return { ok: false, cancelled: false, error: `Soubor se nepodařilo uložit: ${why(e)}` };
  }
  if (!ref) return { ok: false, cancelled: true };
  await platform.files.remember(model.project.id, ref).catch(() => undefined);
  const label = versionedFileName(baseOfFile(ref.name), platform.now());
  const v = await archive
    .save({ model, kind: 'manual', dirty: false, text, fileName: ref.name, label, sample: opts.sample })
    .catch((e: unknown) => ({ ok: false as const, error: why(e), quota: false }));
  return v.ok ? { ok: true, ref, label } : { ok: true, ref, label, warning: v.error };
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
