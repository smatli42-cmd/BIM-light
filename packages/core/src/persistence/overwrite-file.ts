// Přepsání souboru projektu při Uložit: soubor, který mezitím změnil někdo jiný, se bez dotazu nepřepíše (RD-25),
// soubor z novějšího programu vůbec ne a soubor ze staršího formátu se nejdřív zálohuje
// (docs/postup-ci-prepinace.md 8).
import { SCHEMA_VERSION } from '../model/types.ts';
import { textStamp } from '../standards/fingerprint.ts';
import { backupFileName, projectSchema } from './project-file.ts';
import type { ProjectArchive } from './project-archive.ts';
import type { FileRef, ProjectPlatform } from './project-files.ts';

/** Soubor mezitím změnil někdo jiný; nic se nezapsalo (RD-25). */
export interface FileChanged {
  readonly ok: false;
  readonly cancelled: false;
  readonly changed: string;
  /** Uložil ho novější program: přepsat nejde vůbec, jen uložit jinam. */
  readonly newer?: true;
  readonly error: string;
}

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Soubor na disku se liší od toho, co program naposledy přečetl nebo zapsal (a není to totéž, co se ukládá). */
const changedElsewhere = (now: string, ref: FileRef, text: string): boolean =>
  now !== text && textStamp(now) !== ref.stamp;

/**
 * Záloha souboru ze staršího formátu, než ho uložení převede: starší program (pracovní verze) by převedený soubor
 * už neotevřel. Prohlížeč smí psát jen do vybraného souboru, proto jde záloha do Stažených souborů. Zrušené stažení
 * ale program nepozná, proto je původní text vždy i mezi verzemi projektu `key`, ověřený přečtením. Chyba uložení
 * zastaví; soubor z novějšího programu také.
 */
export function backups(platform: ProjectPlatform, archive: ProjectArchive, key: string) {
  const made: { name?: string } = {};
  const keep = async (name: string, old: string) => {
    const schema = projectSchema(old);
    if (schema === undefined || schema === SCHEMA_VERSION) return;
    if (schema > SCHEMA_VERSION)
      throw new Error(`${name} je z novější verze programu, proto se nepřepsal. Vyber jiný název`);
    const copy = backupFileName(name, schema);
    try {
      await archive.keepOriginal(key, copy, old, schema);
      await platform.files.backup(copy, old);
    } catch (e) {
      throw new Error(`původní soubor se nepodařilo zálohovat (${why(e)}), proto se nepřepsal`, { cause: e });
    }
    made.name = copy;
  };
  return { made, keep };
}

/** Přepíše soubor `target`; vrací odkaz, nebo proč se nepřepsal. */
export async function overwrite(
  platform: ProjectPlatform,
  target: FileRef,
  text: string,
  force: boolean,
  keep: (name: string, old: string) => Promise<void>,
): Promise<{ readonly ref: FileRef } | FileChanged> {
  const old = await platform.files.read(target);
  const no = { ok: false as const, cancelled: false as const, changed: target.name };
  if (old !== undefined && (projectSchema(old) ?? 0) > SCHEMA_VERSION)
    return { ...no, newer: true, error: `Soubor ${target.name} je z novější verze programu` };
  if (old !== undefined && !force && changedElsewhere(old, target, text))
    return { ...no, error: `Soubor ${target.name} se mezitím změnil` };
  if (old !== undefined) await keep(target.name, old);
  return { ref: await platform.files.save(target, text) };
}
