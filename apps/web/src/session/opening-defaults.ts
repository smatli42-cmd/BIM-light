// Výchozí volby nástrojů v sezení: rozměry nového otvoru (plán stěn Z4; mění je panel vpravo) a volby příkazů.
import type { SectionDimOrientation, Status } from '@bim-light/core';
export interface OpeningDefaults {
  width: number;
  height: number;
  sill: number;
  kind: 'through' | 'niche';
  depth: number;
  side: 'ref' | 'opp';
  /** Hostitel nového otvoru: stěna (klik na stěnu), nebo deska (obrys v půdorysu, D3). */
  host: 'wall' | 'slab';
  /** Geometrická metoda obrysu otvoru v desce. */
  slabMethod: 'polygon' | 'rect' | 'rotated';
}

/** Výchozí nový otvor: okno 1200 × 1500, parapet 900, průchozí (nika hloubky 150 z referenční strany). */
export const OPENING_DEFAULTS: Readonly<OpeningDefaults> = {
  width: 1200,
  height: 1500,
  sill: 900,
  kind: 'through',
  depth: 150,
  side: 'ref',
  host: 'wall',
  slabMethod: 'rect',
};

/** Volby příkazů nad výběrem (info box / okno příkazu): kopie, pole, mřížka, Změnit velikost. */
/** Parametr mezery pro příkaz wall.split podle volby nástroje (prázdný = bez mezery). */
export const splitGap = (s: { options: { splitGap: number } }) =>
  s.options.splitGap > 0 ? { gap: s.options.splitGap } : {};

/** Směr kóty na šikmých čarách v řezu v pořadí klávesy Tab; auto = podle cílů (rovnoběžné čáry kolmo). */
export const SLOPE_DIM_DIRS: readonly ('auto' | SectionDimOrientation)[] = [
  'auto',
  'aligned',
  'vertical',
  'horizontal',
];

export const TOOL_OPTIONS = {
  copy: false,
  arrayCount: 3,
  arrayRadial: false,
  /** Pole: rozteč = vzdálenost mezi kopiemi, celková délka = kopie rozdělené rovnoměrně (Revit „Last“). */
  arrayMode: 'spacing' as 'spacing' | 'distribute',
  /** Vícenásobná kopie: pomocná čára od základního bodu originálu, nebo od poslední kopie (Revit Multiple). */
  copyFrom: 'original' as 'original' | 'last',
  /** Rozteč mřížky v mm, 0 = vypnutá (katalog kreslení 2.6: mřížka není, jde zapnout). */
  grid: 0,
  /** Změnit velikost (Ctrl+K): měřítko v % a zda se mění i šířka otvorů. */
  scalePercent: 100,
  scaleOpenings: false,
  /** Stav nových prvků (fáze): výchozí podle pohledu, ruční volba do jeho přepnutí (session/new-status.ts). */
  newStatus: 'new' as Status,
  /** Rozdělit s mezerou (plán stěn Z9, Split with Gap): mezera v mm, 0 = rozdělit bez mezery. */
  splitGap: 0,
  /** Kóta oblouku nástrojem Kóta (klik na oblouk a do volna): poloměr R, nebo průměr ⌀. */
  arcDim: 'radius' as 'radius' | 'diameter',
  /** Nástroj Kóta: kótovat líce a hrany jednotlivě, nebo celou stěnu (Revit „Celé stěny“). */
  dimPick: 'faces' as 'faces' | 'wall',
  /** Celá stěna i se šířkami všech stěn (rohy, příčky). */
  dimWalls: true,
  /** Nástroj Kóta v řezu: směr měření na šikmé střeše. */
  slopeDimDir: 'auto' as 'auto' | SectionDimOrientation,
};
