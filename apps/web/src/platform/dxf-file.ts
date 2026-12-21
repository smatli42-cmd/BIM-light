// Výběr souboru DXF v prohlížeči (Z4): vrací jméno a bajty, text z nich udělá jádro (kódování 1250 / UTF-8).
// Nabídne i DWG – jádro pak poradí převod (jinak by uživatel svůj soubor jen neviděl).
import { DXF_LIMITS, tooBig } from '@bim-light/core';
import { cancelled, hasFileAccess, pickers, pickWithInput } from './files-browser.ts';

const TYPES = [{ description: 'Výkres DXF', accept: { 'application/dxf': ['.dxf', '.dwg'] } }];

async function pick(): Promise<File | null> {
  if (!hasFileAccess()) return pickWithInput('.dxf,.dwg', 'dxf-file-input');
  try {
    const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
    return h ? await h.getFile() : null;
  } catch (e) {
    if (cancelled(e)) return null;
    throw e;
  }
}

/** Soubor DXF; null = zrušeno; obří soubor se ani nečte. */
export async function openDxfFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const f = await pick();
  if (!f) return null;
  if (f.size > DXF_LIMITS.size) tooBig(f.size);
  return { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
}
