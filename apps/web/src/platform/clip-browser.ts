// Schránka a soubor s výběrem v prohlížeči (rozhraní ClipPlatform z jádra, základ 13): kopie mezi projekty
// v různých kartách jde přes úložiště sdílené kartami téže adresy (verze a kontrola tvaru jako ostatní
// uložená data, základ 35), soubor .bimmod přes souborové API (Chrome, Edge) nebo stažení a výběr souboru.
import { CLIP_EXTENSION, type ClipPlatform, type SharedClip } from '@bim-light/core';
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';
import { finiteNumber, plainObject, readStored, writeStored, type StoredSpec } from './stored.ts';

export const SHARED_CLIP: StoredSpec<SharedClip | null> = {
  key: 'bim-light.schranka',
  version: 1,
  fallback: () => null,
  parse(data) {
    const o = plainObject(data);
    const stamp = finiteNumber(o?.['stamp']);
    if (!o || typeof o['text'] !== 'string' || stamp === undefined) return undefined;
    const error = typeof o['error'] === 'string' ? { error: o['error'] } : {};
    return { text: o['text'], stamp, ...error };
  },
};

/** Hláška, když se výběr do úložiště sdíleného kartami nevejde. */
export const TOO_BIG =
  'Výběr se do schránky mezi kartami nevešel – přenes ho přes Soubor › Uložit výběr do souboru… a Vložit ze souboru….';

const TYPES = [{ description: 'Výběr BIM-light', accept: { 'application/json': [CLIP_EXTENSION] } }];

export const browserClip: ClipPlatform = {
  write(clip) {
    if (writeStored(SHARED_CLIP, clip)) return Promise.resolve();
    // Plné úložiště: jiná karta nesmí vložit starší výběr – dostane aspoň hlášku.
    writeStored(SHARED_CLIP, { text: '', stamp: clip.stamp, error: TOO_BIG });
    return Promise.reject(new Error(TOO_BIG));
  },
  read: () => Promise.resolve(readStored(SHARED_CLIP)),
  async saveFile(suggestedName, text) {
    if (!hasFileAccess()) return (download(suggestedName, text), suggestedName);
    try {
      const h = await pickers().showSaveFilePicker?.({ suggestedName, types: TYPES });
      if (!h) return null;
      await writeHandle(h, text);
      return h.name;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  },
  async openFile() {
    if (hasFileAccess()) {
      try {
        const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
        return h ? await (await h.getFile()).text() : null;
      } catch (e) {
        if (cancelled(e)) return null;
        throw e;
      }
    }
    const file = await pickWithInput(`${CLIP_EXTENSION},application/json`, 'clip-file-input');
    return file ? await file.text() : null;
  },
};
