// Šířky panelů D (info box), F (Obsah) a panelu editoru skříně nastavené tažením dělítka (koncepce rozhraní, část 2).
// Pamatují se v prohlížeči (pohodlí jednoho uživatele, ne data projektu) a platí přes proměnné CSS.
// Šířka je v px při původní velikosti rozhraní; v CSS jde v rem, takže roste s velikostí rozhraní.
// Čtení a zápis jen přes platform/stored.ts (základ 35a: verze a kontrola tvaru).
import { STACK_SPLIT } from '../session/screen.ts';
import { finiteNumber, plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

/** `side` = pravý panel po revizi R6 (?flags=rozhrani-sekce), `content` = dnešní. */
export type PanelName = 'infobox' | 'content' | 'cabinet' | 'side';

/** Info box 233 = 280 px při Střední velikosti (1 rem = 12 px), jako schválená maketa R5. */
export const PANEL_DEFAULT: Record<PanelName, number> = {
  infobox: 233,
  content: 300,
  cabinet: 234,
  side: 242,
};

export const PANEL_MIN = 200;
export const PANEL_MAX = 600;

/** Šířka omezená na rozumný rozsah (panel nezmizí ani nezabere celé okno). */
export function clampPanel(w: number): number {
  return Math.round(Math.min(PANEL_MAX, Math.max(PANEL_MIN, w)));
}

/** Uložené šířky; verze 0 = zápis před obálkou se stejným tvarem. Nesmyslné pole → výchozí šířka. */
export const PANELS_STORED: StoredSpec<Record<PanelName, number>> = {
  key: 'bim-light.panels',
  version: 1,
  fallback: () => ({ ...PANEL_DEFAULT }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    return {
      infobox: clampPanel(finiteNumber(o['infobox']) ?? PANEL_DEFAULT.infobox),
      content: clampPanel(finiteNumber(o['content']) ?? PANEL_DEFAULT.content),
      cabinet: clampPanel(finiteNumber(o['cabinet']) ?? PANEL_DEFAULT.cabinet),
      side: clampPanel(finiteNumber(o['side']) ?? PANEL_DEFAULT.side),
    };
  },
  migrate: { 0: (d) => d },
};

export function loadPanelSizes(): Record<PanelName, number> {
  return readStored(PANELS_STORED);
}

/** Nastaví šířku panelu (proměnná CSS --infobox-w / --content-w / --cabinet-w / --side-w) a zapamatuje ji. */
export function setPanelWidth(name: PanelName, w: number) {
  const sizes = loadPanelSizes();
  sizes[name] = clampPanel(w);
  document.documentElement.style.setProperty(`--${name}-w`, `${sizes[name] / 10}rem`);
  writeStored(PANELS_STORED, sizes);
}

export function applyPanelSizes() {
  const sizes = loadPanelSizes();
  for (const name of Object.keys(sizes) as PanelName[]) {
    document.documentElement.style.setProperty(`--${name}-w`, `${sizes[name] / 10}rem`);
  }
}

export const SPLIT_DEFAULT = 0.5;

/** Podíl prvního ze dvou oken vedle sebe (0,15–0,85), aby žádné okno nezmizelo. */
export function clampSplit(r: number): number {
  return Math.round(Math.min(0.85, Math.max(0.15, r)) * 1000) / 1000;
}

/** Uložený podíl oken; verze 0 = holé číslo před obálkou. */
export const SPLIT_STORED: StoredSpec<number> = {
  key: 'bim-light.windows-split',
  version: 1,
  fallback: () => SPLIT_DEFAULT,
  parse: (data) => {
    const v = finiteNumber(data);
    return v === undefined || v <= 0 ? undefined : clampSplit(v);
  },
  migrate: { 0: (d) => d },
};

/** Nastaví podíl prvního okna (proměnná CSS --win-split) a zapamatuje ho. */
export function setWindowSplit(r: number) {
  const v = clampSplit(r);
  document.documentElement.style.setProperty('--win-split', `${v * 100}%`);
  writeStored(SPLIT_STORED, v);
}

/** Podíl horního okna, když jsou okna pod sebou (Dvě okna podhledu). */
export const STACK_STORED: StoredSpec<number> = {
  ...SPLIT_STORED,
  key: 'bim-light.windows-stack',
  fallback: () => STACK_SPLIT,
};

export function setStackSplit(r: number) {
  const v = clampSplit(r);
  document.documentElement.style.setProperty('--win-stack', `${v * 100}%`);
  writeStored(STACK_STORED, v);
}

export function applyWindowSplit() {
  document.documentElement.style.setProperty('--win-stack', `${readStored(STACK_STORED) * 100}%`);
  const v = readStored(SPLIT_STORED);
  document.documentElement.style.setProperty('--win-split', `${v * 100}%`);
}
