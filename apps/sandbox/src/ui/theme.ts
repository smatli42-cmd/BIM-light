// Motiv rozhraní, podklad výkresu a velikost rozhraní (koncepce rozhraní, část 5). Výchozí světlý,
// Střední; volba se pamatuje v prohlížeči (pohodlí jednoho uživatele, ne data projektu).
// Čtení a zápis jen přes platform/stored.ts (základ 35a: verze a kontrola tvaru).
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import type { Paper } from '../render/paper.ts';
import { isUiSize, type UiSize } from '../session/ui-scale.ts';

export type Theme = 'light' | 'dark';

export interface SavedLook {
  theme: Theme;
  paper: Paper;
  size: UiSize;
}

export const LOOK_DEFAULT: SavedLook = { theme: 'light', paper: 'light', size: 'medium' };

/** Uložený vzhled; verze 0 = zápis před obálkou. Neznámá hodnota pole → výchozí. */
export const LOOK_STORED: StoredSpec<SavedLook> = {
  key: 'bim-light.ui',
  version: 1,
  fallback: () => ({ ...LOOK_DEFAULT }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    return {
      theme: o['theme'] === 'dark' ? 'dark' : 'light',
      paper: o['paper'] === 'dark' ? 'dark' : 'light',
      size: isUiSize(o['size']) ? o['size'] : 'medium',
    };
  },
  migrate: { 0: (d) => d },
};

export function loadUi(): SavedLook {
  return readStored(LOOK_STORED);
}

export function saveUi(v: SavedLook) {
  writeStored(LOOK_STORED, v);
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
