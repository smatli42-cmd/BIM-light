// Složka záloh v prohlížeči (File System Access, Chrome a Edge; docs/STAV-ukladani.md 26–35). Uživatel ji vybere
// jednou, odkaz a počet záloh leží v databázi projektů (pracovní verze má vlastní, channel.ts). Povolení platí do
// zavření poslední karty programu; pak se prohlížeč při prvním Uložit zeptá znovu a nabídne „Povolit při každé návštěvě“.
import { BACKUP_COUNT, BACKUP_COUNT_MAX, type BackupDir, type BackupPlace } from '@bim-light/core';
import { storageName } from './channel.ts';
import { cancelled, hasFileAccess, pickers, writeHandle, type Handle } from './files-browser.ts';
import { STORES, tx } from './idb.ts';

const MODE = { mode: 'readwrite' } as const;

export interface DirHandle {
  readonly name: string;
  readonly kind: 'directory';
  values(): AsyncIterable<{ readonly name: string; readonly kind: 'file' | 'directory' }>;
  getFileHandle(name: string, o?: { create: boolean }): Promise<Handle>;
  getDirectoryHandle(name: string, o?: { create: boolean }): Promise<DirHandle>;
  removeEntry(name: string): Promise<void>;
  queryPermission?(o: typeof MODE): Promise<PermissionState>;
  requestPermission?(o: typeof MODE): Promise<PermissionState>;
}

/** Do složky jde psát (Chrome, Edge); jinde zálohy zůstávají v prohlížeči. */
export const hasFolderAccess = () => hasFileAccess() && typeof pickers().showDirectoryPicker === 'function';

/** Uložené nastavení záloh. */
interface Saved {
  readonly handle?: DirHandle | undefined;
  readonly count?: number | undefined;
  /** Nabídku složky uživatel odložil (čas v ms). */
  readonly postponed?: number | undefined;
}

/** Klíč vedle odkazů na soubory projektů; GlobalId projektu takhle nevypadá. */
const KEY = 'slozka-zaloh';

async function load(): Promise<Saved> {
  const raw = (await tx(STORES.handles, 'readonly', (s) => s.get(KEY))) as Saved | null | undefined;
  return raw && typeof raw === 'object' ? raw : {};
}

async function change(part: Saved) {
  const next = { ...(await load()), ...part };
  await tx(STORES.handles, 'readwrite', (s) => s.put(next, KEY));
}

const named = (e: unknown, name: string) => e instanceof DOMException && e.name === name;

/** Chyba prohlížeče srozumitelně. */
function explain(e: unknown, folder: string): Error {
  const say = (text: string) => new Error(text, { cause: e });
  if (named(e, 'NotFoundError'))
    return say(`složka ${folder} na disku není (přesunutá, smazaná nebo odpojená)`);
  if (named(e, 'QuotaExceededError')) return say('na disku není dost místa');
  if (named(e, 'NotAllowedError') || named(e, 'NoModificationAllowedError'))
    return say(`do složky ${folder} nejde zapisovat`);
  if (named(e, 'NotReadableError') || named(e, 'InvalidStateError'))
    return say(`záloha ve složce ${folder} teď nejde přečíst (drží ji jiný program, nebo se teprve stahuje)`);
  return e instanceof Error ? e : new Error(String(e));
}

/** Neexistující položka = undefined. */
const orNone = (e: unknown) => {
  if (named(e, 'NotFoundError')) return undefined;
  throw e;
};

/** Na kontrolu složky a na jednu práci s ní (ms): disk v síti, který neodpovídá, nesmí zdržet uložení projektu. */
const CHECK_MS = 5000;
const WORK_MS = 20_000;

/** Připojení ke složce: jakmile jednou neodpoví, další pokusy téhož uložení už nečekají. */
interface Link {
  dead?: boolean;
}

function inTime<T>(work: () => Promise<T>, ms: number, link: Link, folder: string): Promise<T> {
  const late = () => new Error(`složka ${folder} neodpovídá (odpojený nebo pomalý disk v síti)`);
  if (link.dead) return Promise.reject(late());
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      link.dead = true;
      reject(late());
    }, ms);
    void work()
      .then(resolve, reject)
      .finally(() => clearTimeout(timer));
  });
}

export function browserDir(h: DirHandle, link: Link = {}, ms = WORK_MS): BackupDir {
  const clear = <T>(work: () => Promise<T>) =>
    inTime(work, ms, link, h.name).catch((e: unknown) => {
      throw explain(e, h.name);
    });
  const sub = (d: DirHandle) => browserDir(d, link);
  return {
    name: h.name,
    list: () =>
      clear(async () => {
        const files: string[] = [];
        const dirs: string[] = [];
        for await (const e of h.values()) (e.kind === 'file' ? files : dirs).push(e.name);
        return { files, dirs };
      }),
    read: (file) =>
      clear(() =>
        h
          .getFileHandle(file)
          .then(async (f) => (await f.getFile()).text())
          .catch(orNone),
      ),
    write: (file, text) =>
      clear(() => h.getFileHandle(file, { create: true }).then((f) => writeHandle(f, text))),
    remove: (file) => clear(() => h.removeEntry(file)),
    dir: (name) => clear(() => h.getDirectoryHandle(name).then(sub).catch(orNone)),
    makeDir: (name) => clear(() => h.getDirectoryHandle(name, { create: true }).then(sub)),
  };
}

/** Uživatel povolení v této kartě odmítl: Uložit se znovu neptá, jen Nastavení. */
let refused = false;

const granted = async (h: DirHandle) => !h.queryPermission || (await h.queryPermission(MODE)) === 'granted';

async function allow(h: DirHandle) {
  if (await granted(h)) return;
  if (refused) throw new Error(`zápis do složky ${h.name} není povolený`);
  // Prohlížeč se smí zeptat jen krátce po kliku nebo klávese. Když nestihl (uživatel zrovna odpovídal na
  // soubor), není to odmítnutí a příští Uložit se zeptá.
  const answer = await h.requestPermission?.(MODE).catch((e: unknown) => {
    if (named(e, 'SecurityError')) throw new Error('prohlížeč se na povolení složky zeptá až příště');
    throw e;
  });
  if (answer === 'granted') return;
  refused = true;
  throw new Error(`zápis do složky ${h.name} není povolený`);
}

const countOf = (s: Saved) => s.count ?? BACKUP_COUNT;

export const browserBackups: BackupPlace = {
  count: async () => countOf(await load()),
  async open() {
    const { handle } = await load();
    if (!handle) return undefined;
    await allow(handle);
    const link: Link = {};
    // Složka mohla od minula zmizet (odpojený disk): pozná se hned, ne až uprostřed zálohy.
    await browserDir(handle, link, CHECK_MS).list();
    return browserDir(handle, link);
  },
};

export interface BackupSettings {
  readonly count: number;
  /** Název vybrané složky (celou cestu prohlížeč neprozradí). */
  readonly folder?: string | undefined;
  /** Složka má teď povolený zápis. */
  readonly allowed: boolean;
}

export async function backupSettings(): Promise<BackupSettings> {
  const s = await load();
  return { count: countOf(s), folder: s.handle?.name, allowed: !!s.handle && (await granted(s.handle)) };
}

export const setBackupCount = (n: number) =>
  change({ count: Math.max(0, Math.min(BACKUP_COUNT_MAX, Math.round(n))) });

/** Výběr složky v okně systému; false = zrušeno (i po odmítnutí složky, kterou prohlížeč nepovolí). */
export async function pickBackupFolder(): Promise<boolean> {
  try {
    const handle = await pickers().showDirectoryPicker?.({ id: storageName('bim-light-zalohy'), ...MODE });
    if (!handle) return false;
    refused = false;
    await allow(handle);
    await change({ handle });
    return true;
  } catch (e) {
    if (cancelled(e)) return false;
    throw e;
  }
}

/** Znovu se zeptá na povolení vybrané složky (tlačítko v Nastavení). */
export async function allowBackupFolder() {
  refused = false;
  await browserBackups.open();
}

const WEEK_MS = 7 * 24 * 3600_000;

/** Má se po uložení nabídnout výběr složky? Odložená nabídka se vrátí po týdnu. */
export async function shouldOfferFolder(now = Date.now()): Promise<boolean> {
  const s = await load();
  return !s.handle && countOf(s) > 0 && now - (s.postponed ?? -WEEK_MS) >= WEEK_MS;
}

export const postponeOffer = () => change({ postponed: Date.now() });
