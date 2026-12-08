// Šest pater přepisů (základ 11) a „proč“: které patro a který zdroj rozhodl o vlastnosti.
// Společné pro grafiku prvku (graphics.ts) i hodnoty položek kresby (items/).
export type Level = 1 | 2 | 3 | 4 | 5 | 6;

export const LEVEL_NAMES: Readonly<Record<Level, string>> = {
  1: 'materiál a kategorie',
  2: 'styl',
  3: 'pravidla',
  4: 'úprava pohledu',
  5: 'přepis prvku ve všech pohledech',
  6: 'přepis prvku v tomto pohledu',
};

export interface Reason {
  readonly level: Level;
  readonly levelName: string;
  /** Co přesně rozhodlo: název kategorie, stylu, pravidla… */
  readonly source: string;
}
