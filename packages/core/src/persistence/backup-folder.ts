// Zálohy souboru projektu ve složce (docs/STAV-ukladani.md 26–35), vzor Revit: „Dům.bim“ má ve složce záloh podsložku
// „Dům – zálohy“ se soubory „Dům.0001.bim“, „Dům.0002.bim“… Komu podsložka patří a co v ní založil program, říká
// soubor se seznamem; maže se jen to, co je v seznamu a nikdo to od té doby nezměnil. Jádro zná jen rozhraní složky:
// v prohlížeči ho plní File System Access, v desktopu disk.
import { uniqueName } from '../model/unique-name.ts';
import { textStamp } from '../standards/fingerprint.ts';
import { PROJECT_EXTENSION } from './project-file.ts';

/** Složka na disku. Chybu čtení nebo zápisu vyhodí; co neexistuje, je undefined. */
export interface BackupDir {
  readonly name: string;
  /** Názvy souborů a podsložek. */
  list(): Promise<{ readonly files: readonly string[]; readonly dirs: readonly string[] }>;
  read(file: string): Promise<string | undefined>;
  /** Zapíše celý soubor, nebo nic. */
  write(file: string, text: string): Promise<void>;
  remove(file: string): Promise<void>;
  dir(name: string): Promise<BackupDir | undefined>;
  makeDir(name: string): Promise<BackupDir>;
}

/** Místo záloh podle nastavení uživatele. */
export interface BackupPlace {
  /** Kolik číslovaných záloh souboru držet; 0 = vypnuto. */
  count(): Promise<number>;
  /** Složka, do které se smí psát; undefined = uživatel žádnou nevybral. Nejde-li použít, vyhodí důvod. */
  open(): Promise<BackupDir | undefined>;
}

export const BACKUP_COUNT = 10;
export const BACKUP_COUNT_MAX = 100;

/** Soubor se seznamem záloh v podsložce projektu. */
export const BACKUP_LIST = 'bim-light-zalohy.json';
const LIST_FORMAT = 'bim-light-backups';
const DIR_SUFFIX = ' – zálohy';

export interface BackupFile {
  readonly file: string;
  /** Otisk obsahu: soubor s jiným obsahem už není ten, který program založil, a nemaže se. */
  readonly stamp: string;
  /** Kdy byl tenhle stav projektu uložený (ISO). */
  readonly savedAt: string;
  readonly size: number;
  /** Původní soubor před převodem na nový formát: nepočítá se a nemaže. */
  readonly original?: true;
}

interface BackupIndex {
  readonly format: typeof LIST_FORMAT;
  /** Klíč projektu (GlobalId), kterému podsložka patří. */
  readonly project: string;
  readonly files: readonly BackupFile[];
}

/** Záloha v seznamu pro obnovení. */
export interface DiskBackup extends BackupFile {
  readonly dir: string;
}

export interface BackupJob {
  readonly key: string;
  /** Název zálohovaného souboru bez přípony. */
  readonly base: string;
  readonly text: string;
  readonly savedAt: Date;
  /** Název zálohy před převodem; bez něj dostane záloha další číslo. */
  readonly original?: string;
}

const isFile = (v: unknown): v is BackupFile => {
  const f = v as Partial<BackupFile> | null;
  const texts = [f?.file, f?.stamp, f?.savedAt];
  return !!f && texts.every((t) => typeof t === 'string') && typeof f.size === 'number';
};

async function readIndex(dir: BackupDir): Promise<BackupIndex | undefined> {
  const text = await dir.read(BACKUP_LIST);
  if (!text) return undefined;
  try {
    const raw = JSON.parse(text) as Partial<BackupIndex> | null;
    if (raw?.format !== LIST_FORMAT || typeof raw.project !== 'string' || !Array.isArray(raw.files))
      return undefined;
    return { format: LIST_FORMAT, project: raw.project, files: raw.files.filter(isFile) };
  } catch {
    return undefined;
  }
}

const writeIndex = (dir: BackupDir, index: BackupIndex) =>
  dir.write(BACKUP_LIST, JSON.stringify(index, null, 1));

/**
 * Podsložka projektu. Hledá se mezi všemi podsložkami toho názvu („Dům – zálohy“, „Dům – zálohy (2)“…); cizí se
 * nepoužije a nová dostane první volný název.
 */
async function projectDir(root: BackupDir, base: string, key: string) {
  const there = new Map((await root.list()).dirs.map((d) => [d.toLowerCase(), d]));
  let free: { name: string; dir?: BackupDir } | undefined;
  for (let n = 1; n <= there.size + 1; n++) {
    const wanted = `${base}${DIR_SUFFIX}${n > 1 ? ` (${n})` : ''}`;
    const name = there.get(wanted.toLowerCase());
    const dir = name === undefined ? undefined : await root.dir(name);
    if (!dir) {
      free ??= { name: wanted };
      continue;
    }
    const index = await readIndex(dir);
    if (index?.project === key) return { name: dir.name, dir, index };
    // Prázdná složka po nedokončeném založení je volná.
    const all = index ? undefined : await dir.list();
    if (all && all.files.length + all.dirs.length === 0) free ??= { name: dir.name, dir };
  }
  return { name: free?.name ?? base + DIR_SUFFIX, dir: free?.dir, index: undefined };
}

/** Číslo zálohy „Dům.0012.bim“; jiný soubor = 0. */
function numberOf(file: string, base: string): number {
  const [low, start] = [file.toLowerCase(), `${base.toLowerCase()}.`];
  if (!low.startsWith(start) || !low.endsWith(PROJECT_EXTENSION)) return 0;
  const digits = low.slice(start.length, -PROJECT_EXTENSION.length);
  return /^\d{4,}$/.test(digits) ? Number(digits) : 0;
}

/** Volný název: číslo o jedna vyšší než nejvyšší ve složce i v seznamu, nikdy název existujícího souboru. */
function backupName(job: BackupJob, taken: readonly string[]): string {
  if (!job.original) {
    const last = taken.reduce((max, f) => Math.max(max, numberOf(f, job.base)), 0);
    return `${job.base}.${String(last + 1).padStart(4, '0')}${PROJECT_EXTENSION}`;
  }
  const stem = job.original.slice(0, -PROJECT_EXTENSION.length);
  // Disk nerozlišuje velikost písmen: „dům – …“ obsadí i „Dům – …“.
  const same = taken.map((f) =>
    f.toLowerCase().startsWith(stem.toLowerCase()) ? stem + f.slice(stem.length) : f,
  );
  return uniqueName(same, job.original, (n) => `${stem} (${n})${PROJECT_EXTENSION}`);
}

/** Týž obsah už zálohu má (minulé uložení po záloze spadlo): druhá by jen vytlačila starší. */
async function already(dir: BackupDir, files: readonly BackupFile[], job: BackupJob) {
  const same = files.filter((f) => !!f.original === !!job.original);
  const last = job.original ? same.find((f) => f.stamp === textStamp(job.text)) : same.at(-1);
  if (last?.stamp !== textStamp(job.text)) return undefined;
  return (await dir.read(last.file)) === job.text ? last.file : undefined;
}

/** Uloží zálohu a ověří ji přečtením; vrátí její název. Při chybě po sobě uklidí a vyhodí ji. */
export async function storeBackup(root: BackupDir, job: BackupJob): Promise<string> {
  const found = await projectDir(root, job.base, job.key);
  const dir = found.dir ?? (await root.makeDir(found.name));
  const files = found.index?.files ?? [];
  const same = await already(dir, files, job);
  if (same) return same;
  const file = backupName(job, [...(await dir.list()).files, ...files.map((f) => f.file)]);
  const entry: BackupFile = {
    file,
    stamp: textStamp(job.text),
    savedAt: job.savedAt.toISOString(),
    size: job.text.length,
    ...(job.original ? { original: true as const } : {}),
  };
  try {
    await dir.write(file, job.text);
    if ((await dir.read(file)) !== job.text) throw new Error('záloha se nepřečetla stejná');
    await writeIndex(dir, { format: LIST_FORMAT, project: job.key, files: [...files, entry] });
  } catch (e) {
    await dir.remove(file).catch(() => undefined);
    // Nedopsaný seznam v nové podsložce by ji navždy označil za cizí.
    if (!found.index) await dir.remove(BACKUP_LIST).catch(() => undefined);
    throw e;
  }
  return file;
}

/** Smaže nejstarší číslované zálohy souboru nad `count`; soubor, který mezitím někdo změnil, nechá být. */
export async function pruneBackups(root: BackupDir, base: string, key: string, count: number): Promise<void> {
  const { dir, index } = await projectDir(root, base, key);
  if (!dir || !index || count < 1) return;
  const there = new Set((await dir.list()).files);
  const extra = index.files.filter((f) => !f.original && there.has(f.file)).slice(0, -count);
  if (extra.length === 0) return;
  const gone = new Set<string>();
  for (const f of extra) {
    const text = await dir.read(f.file);
    if (text === undefined || textStamp(text) !== f.stamp) continue;
    await dir.remove(f.file);
    gone.add(f.file);
  }
  if (gone.size) await writeIndex(dir, { ...index, files: index.files.filter((f) => !gone.has(f.file)) });
}

/** Všechny zálohy projektu ve složce (i po přejmenování souboru), nejnovější nahoře. */
export async function listBackups(root: BackupDir, key: string): Promise<DiskBackup[]> {
  const names = (await root.list()).dirs.filter((d) => d.includes(DIR_SUFFIX));
  const all = await Promise.all(
    names.map(async (name) => {
      const dir = await root.dir(name);
      const index = dir && (await readIndex(dir));
      if (!dir || index?.project !== key) return [];
      const there = new Set((await dir.list()).files);
      return index.files.filter((f) => there.has(f.file)).map((f) => ({ ...f, dir: name }));
    }),
  );
  return all.flat().sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.file.localeCompare(a.file));
}

export async function readBackup(root: BackupDir, b: DiskBackup): Promise<string> {
  const text = await (await root.dir(b.dir))?.read(b.file);
  if (text === undefined) throw new Error(`Záloha ${b.file} ve složce už není`);
  return text;
}
