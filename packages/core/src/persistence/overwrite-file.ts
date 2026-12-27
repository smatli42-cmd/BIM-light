// Přepsání souboru projektu při Uložit: soubor, který mezitím změnil někdo jiný, se bez dotazu nepřepíše (RD-25),
// soubor z novějšího programu vůbec ne a soubor ze staršího formátu se nejdřív zálohuje
// (docs/postup-ci-prepinace.md 8).
import { SCHEMA_VERSION } from '../model/types.ts';
import { textStamp } from '../standards/fingerprint.ts';
import { storeBackup, pruneBackups, type BackupDir } from './backup-folder.ts';
import { backupFileName, baseOfFile, projectSchema } from './project-file.ts';
import type { ProjectArchive } from './project-archive.ts';
import type { FileRef, KeepOld, ProjectPlatform } from './project-files.ts';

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

/** Co uložení zazálohovalo. */
export interface MadeBackups {
  /** Původní soubor před převodem; `inFolder` = ve složce záloh, jinak ve Stažených souborech. */
  converted?: { readonly name: string; readonly inFolder: boolean };
  /** Číslovaná záloha ve složce záloh („Dům.0012.bim“). */
  disk?: string;
  /** Složka záloh je vybraná, ale záloha se do ní nedostala. */
  problem?: string;
}

/**
 * Zálohy obsahu, který uložení `text` přepíše. Číslovaná záloha do složky záloh: její chyba uložení nezastaví (předchozí
 * verze je v prohlížeči), jen se ohlásí. Soubor ze staršího formátu se zálohuje vždy, starší program (pracovní verze) by
 * převedený už neotevřel: do složky záloh, jinak do Stažených souborů. Zrušené stažení program nepozná, proto je původní
 * text i mezi verzemi projektu `key`, ověřený přečtením; chyba téhle zálohy uložení zastaví. Soubor z novějšího
 * programu se nepřepíše. `tidy` po povedeném uložení smaže nejstarší zálohy nad nastavený počet.
 */
export function backups(platform: ProjectPlatform, archive: ProjectArchive, key: string, text: string) {
  const made: MadeBackups = {};
  let tidy = async () => {};
  const toFolder = async (name: string, old: string, at?: Date, original?: string) => {
    try {
      const count = (await platform.backups?.count()) ?? 0;
      if (count < 1 && !original) return undefined;
      const root: BackupDir | undefined = await platform.backups?.open();
      if (!root) return undefined;
      const base = baseOfFile(name);
      const savedAt = at ?? platform.now();
      const file = await storeBackup(root, { key, base, text: old, savedAt, ...(original && { original }) });
      tidy = () => pruneBackups(root, base, key, count).catch(() => undefined);
      return file;
    } catch (e) {
      made.problem = why(e);
      return undefined;
    }
  };
  const keep: KeepOld = async (name, old, at) => {
    const schema = projectSchema(old);
    if (schema === undefined || schema === SCHEMA_VERSION) {
      const file = old === text ? undefined : await toFolder(name, old, at);
      if (file) made.disk = file;
      return;
    }
    if (schema > SCHEMA_VERSION)
      throw new Error(`${name} je z novější verze programu, proto se nepřepsal. Vyber jiný název`);
    const copy = backupFileName(name, schema);
    try {
      await archive.keepOriginal(key, copy, old, schema);
      const file = await toFolder(name, old, at, copy);
      if (!file) await platform.files.backup(copy, old);
      made.converted = { name: file ?? copy, inFolder: !!file };
    } catch (e) {
      throw new Error(`původní soubor se nepodařilo zálohovat (${why(e)}), proto se nepřepsal`, { cause: e });
    }
  };
  return { made, keep, tidy: () => tidy() };
}

const savedAt = (platform: ProjectPlatform, ref: FileRef) =>
  platform.files.savedAt?.(ref).catch(() => undefined);

/** Přepíše soubor `target`; vrací odkaz, nebo proč se nepřepsal. */
export async function overwrite(
  platform: ProjectPlatform,
  target: FileRef,
  text: string,
  force: boolean,
  keep: KeepOld,
): Promise<{ readonly ref: FileRef } | FileChanged> {
  const old = await platform.files.read(target);
  const no = { ok: false as const, cancelled: false as const, changed: target.name };
  if (old !== undefined && (projectSchema(old) ?? 0) > SCHEMA_VERSION)
    return { ...no, newer: true, error: `Soubor ${target.name} je z novější verze programu` };
  if (old !== undefined && !force && changedElsewhere(old, target, text))
    return { ...no, error: `Soubor ${target.name} se mezitím změnil` };
  if (old !== undefined) await keep(target.name, old, await savedAt(platform, target));
  return { ref: await platform.files.save(target, text) };
}
