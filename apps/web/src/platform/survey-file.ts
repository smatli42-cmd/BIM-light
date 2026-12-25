// Výběr souboru od geodeta v prohlížeči (navrh-teren T1c): seznam bodů TXT / CSV nebo výkres DXF. Text z bajtů udělá
// jádro; DWG se nabídne také, aby program mohl poradit převod. Soubor se nikam neposílá.
import { decodeDxf, DXF_LIMITS, tooBig } from '@bim-light/core';
import { cancelled, hasFileAccess, pickers, pickWithInput } from './files-browser.ts';

const EXTENSIONS = ['.txt', '.csv', '.dxf', '.xyz', '.dwg'];
const TYPES = [{ description: 'Zaměření geodeta', accept: { 'text/plain': EXTENSIONS } }];

async function pick(): Promise<File | null> {
  if (!hasFileAccess()) return pickWithInput(EXTENSIONS.join(','), 'survey-file-input');
  try {
    const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
    return h ? await h.getFile() : null;
  } catch (e) {
    if (cancelled(e)) return null;
    throw e;
  }
}

/** Jméno, velikost a text souboru; null = zrušeno, nečitelný soubor = výjimka s radou. */
export async function pickSurveyFile(): Promise<{ name: string; size: number; text: string } | null> {
  const f = await pick();
  if (!f) return null;
  if (f.size > DXF_LIMITS.size) tooBig(f.size);
  return { name: f.name, size: f.size, text: decodeDxf(new Uint8Array(await f.arrayBuffer())) };
}
