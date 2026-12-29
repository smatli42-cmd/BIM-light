// Soubor projektu v prohlížeči (sekce 17, rozhraní ProjectFiles z jádra). Chrome / Edge: File System Access API
// (soubor se přepíše na místě; createWritable zapisuje do dočasného souboru a nahradí ho až při zavření).
// Jinde: výběr souboru <input type=file> a stažení. Odkaz na soubor se pamatuje v IndexedDB (Poslední projekty).
import { PROJECT_EXTENSION, type FileRef, type KeepOld, type ProjectFiles } from '@bim-light/core';
import type { DirHandle } from './backup-folder.ts';
import { STORES, tx } from './idb.ts';

export interface Handle {
  readonly name: string;
  getFile(): Promise<File>;
  isSameEntry?(o: Handle): Promise<boolean>;
  createWritable(): Promise<{
    write(t: string): Promise<void>;
    close(): Promise<void>;
    abort?(): Promise<void>;
  }>;
  queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
}

export interface BrowserFileRef extends FileRef {
  readonly handle?: Handle;
}

const TYPES = [{ description: 'Projekt BIM-light', accept: { 'application/json': [PROJECT_EXTENSION] } }];

export interface Pickers {
  showOpenFilePicker?(o: unknown): Promise<Handle[]>;
  showSaveFilePicker?(o: unknown): Promise<Handle>;
  showDirectoryPicker?(o: unknown): Promise<DirHandle>;
}
export const pickers = () => window as unknown as Pickers;

/** Souborové API je k dispozici (Chrome, Edge). */
export const hasFileAccess = () =>
  typeof pickers().showOpenFilePicker === 'function' && typeof pickers().showSaveFilePicker === 'function';

export const cancelled = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

const named = (e: unknown, ...names: string[]) => e instanceof DOMException && names.includes(e.name);

/** Chyba prohlížeče nad souborem srozumitelně; zrušení dialogu a vlastní hlášky nechá být. */
export function fileProblem(e: unknown, name: string): unknown {
  const say = (text: string) => new Error(text, { cause: e });
  if (named(e, 'NotFoundError'))
    return say(`soubor ${name} na disku není (přesunutý, smazaný nebo odpojený disk). Zkus Uložit jako`);
  if (named(e, 'QuotaExceededError')) return say('na disku není dost místa');
  if (named(e, 'NotAllowedError', 'NoModificationAllowedError'))
    return say(`do souboru ${name} nejde zapisovat (jen pro čtení, nebo ho drží jiný program)`);
  if (named(e, 'NotReadableError', 'InvalidStateError'))
    return say(`soubor ${name} teď nejde přečíst (drží ho jiný program, nebo se teprve stahuje)`);
  return e;
}

const clear = <T>(p: Promise<T>, name: string) =>
  p.catch((e: unknown) => {
    throw fileProblem(e, name);
  });

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Výběr souboru bez souborového API; zrušení dialogu = null. */
export function pickWithInput(
  accept = `${PROJECT_EXTENSION},application/json`,
  testid = 'project-file-input',
): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.dataset['testid'] = testid;
    input.style.display = 'none';
    input.addEventListener('change', () => (resolve(input.files?.[0] ?? null), input.remove()));
    input.addEventListener('cancel', () => (resolve(null), input.remove()));
    document.body.append(input);
    input.click();
  });
}

/** Povolení zápisu; po obnovení stránky se prohlížeč zeptá uživatele. */
async function allowWrite(h: Handle) {
  if (!h.queryPermission || (await h.queryPermission({ mode: 'readwrite' })) === 'granted') return;
  const p = await h.requestPermission?.({ mode: 'readwrite' });
  if (p !== 'granted') throw new Error('prohlížeč nepovolil zápis do souboru');
}

/** Obsah souboru před přepsáním; smazaný soubor = undefined, jiná chyba čtení uložení zastaví (RD-25). */
async function readHandle(h: Handle): Promise<string | undefined> {
  await allowWrite(h);
  try {
    return await (await h.getFile()).text();
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return undefined;
    throw e;
  }
}

export async function writeHandle(h: Handle, text: string) {
  await allowWrite(h);
  const w = await h.createWritable();
  try {
    await w.write(text);
    await w.close();
  } catch (e) {
    // Nedopsaný dočasný soubor se zahodí, původní zůstane.
    await w.abort?.().catch(() => undefined);
    throw e;
  }
}

/** Soubor otevřeného projektu před dialogem Uložit jako; co nejde přečíst bez dotazu, se přeskočí. */
async function contentOf(ref?: FileRef) {
  const handle = (ref as BrowserFileRef | undefined)?.handle;
  const file = await handle?.getFile().catch(() => undefined);
  const text = await file?.text().catch(() => undefined);
  return handle && file && text ? { handle, text, at: new Date(file.lastModified) } : undefined;
}

const modified = async (h: Handle) => new Date((await h.getFile()).lastModified);

/**
 * Přepíše soubor vybraný v Uložit jako; jeho dosavadní obsah dostane nejdřív `keep`. Chrome ho při výběru vyprázdní:
 * u souboru otevřeného projektu se vezme obsah přečtený předem, a když se přepsání nepovede, vrátí se zpátky.
 */
async function replace(
  h: Handle,
  text: string,
  before: Awaited<ReturnType<typeof contentOf>>,
  keep: KeepOld,
) {
  const now = await readHandle(h);
  const emptied = !now && before && (await h.isSameEntry?.(before.handle)) ? before.text : undefined;
  const old = now || emptied;
  try {
    if (old) await keep(h.name, old, now ? await modified(h) : before?.at);
    await writeHandle(h, text);
  } catch (e) {
    if (emptied) await writeHandle(h, emptied).catch(() => undefined);
    throw fileProblem(e, h.name);
  }
}

export const browserFiles: ProjectFiles = {
  async open() {
    if (hasFileAccess()) {
      try {
        const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
        if (!h) return null;
        const ref: BrowserFileRef = { name: h.name, writable: true, handle: h };
        const text = h.getFile().then((f) => f.text());
        return { ref, text: await clear(text, h.name) };
      } catch (e) {
        if (cancelled(e)) return null;
        throw e;
      }
    }
    const file = await pickWithInput();
    return file ? { ref: { name: file.name, writable: false }, text: await file.text() } : null;
  },
  async read(ref) {
    const h = (ref as BrowserFileRef).handle;
    return h && clear(readHandle(h), h.name);
  },
  async peek(ref) {
    try {
      // getFile se na povolení neptá: bez něj (po obnovení stránky, odebrané) skončí chybou.
      const f = await (ref as BrowserFileRef).handle?.getFile();
      return f && { at: f.lastModified, size: f.size, text: () => f.text() };
    } catch {
      return undefined;
    }
  },
  async savedAt(ref) {
    const h = (ref as BrowserFileRef).handle;
    return h && modified(h);
  },
  async save(ref, text) {
    const h = (ref as BrowserFileRef).handle;
    if (h) await clear(writeHandle(h, text), h.name);
    else download(ref.name, text);
    return ref;
  },
  async backup(name, text) {
    download(name, text);
  },
  async saveAs(suggestedName, text, keep, current) {
    if (!hasFileAccess()) {
      download(suggestedName, text);
      return { name: suggestedName, writable: false };
    }
    try {
      const before = await contentOf(current);
      const h = await pickers().showSaveFilePicker?.({ suggestedName, types: TYPES });
      if (!h) return null;
      await replace(h, text, before, keep);
      const ref: BrowserFileRef = { name: h.name, writable: true, handle: h };
      return ref;
    } catch (e) {
      if (cancelled(e)) return null;
      // Okno smí otevřít jen čerstvý stisk klávesy nebo klik; čekalo-li uložení na jiné, už neplatí.
      if (e instanceof DOMException && e.name === 'SecurityError')
        throw new Error('prohlížeč okno pro výběr souboru už nedovolil. Zkus Uložit jako znovu.', {
          cause: e,
        });
      throw e;
    }
  },
  async remember(key, ref) {
    const { name, writable, handle, stamp } = ref as BrowserFileRef;
    await tx(STORES.handles, 'readwrite', (s) => s.put({ name, writable, handle, stamp }, key));
  },
  async recall(key) {
    const ref = (await tx(STORES.handles, 'readonly', (s) => s.get(key))) as Partial<BrowserFileRef> | null;
    const ok = typeof ref?.name === 'string' && typeof ref.writable === 'boolean';
    return ok ? (ref as BrowserFileRef) : undefined;
  },
};
