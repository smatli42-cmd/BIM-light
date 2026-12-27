// Nahrání loga (atyp A6): soubor z disku jde celý do příkazu asset.add, který ho ověří a převede na plochy. Do stránky se
// z něj nic nevkládá.
import { ASSET_MAX_BYTES, type Id } from '@bim-light/core';
import { pickWithInput } from '../platform/files-browser.ts';
import type { Session } from './session.ts';

const asData = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Soubor se nepodařilo přečíst.'));
    r.readAsDataURL(file);
  });

/** Přidá soubor do projektu; null = příkaz ho odmítl a řekl proč. */
export async function addAsset(s: Session, file: File): Promise<Id | null> {
  if (file.size > ASSET_MAX_BYTES) {
    s.toast(`Soubor ${file.name} je větší než 1 MB. Zmenšete ho.`, 'bad');
    return null;
  }
  try {
    const r = s.run('asset.add', { name: file.name, data: await asData(file) });
    return r.ok ? ((r.output?.['assetId'] as Id | undefined) ?? null) : null;
  } catch (e) {
    s.toast(e instanceof Error ? e.message : 'Soubor se nepodařilo přečíst.', 'bad');
    return null;
  }
}

/** Výběr souboru z disku; null = nic nového. */
export async function uploadAsset(s: Session): Promise<Id | null> {
  const file = await pickWithInput('.svg,.png,image/svg+xml,image/png', 'graphic-file-input');
  return file && addAsset(s, file);
}
