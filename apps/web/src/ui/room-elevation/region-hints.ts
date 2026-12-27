// Nápověda nástrojů dělení ploch do stavového řádku okna výkresu obkladu (rozděleno z region-input.ts).

/** Krátká nápověda ke směru nástroje Dělit (štítek nástroje a začátek stavového řádku). */
export const DIVIDE_HINT = {
  v: 'Svisle: klik do dílu = svislá čára přes díl · Shift = přes celou plochu · mezerník = směr',
  h: 'Vodorovně: klik do dílu = vodorovná čára přes díl · Shift = přes celou plochu · mezerník = směr',
  free: 'Šikmo: klik = 1. bod · 2. klik nebo délka číslem, Tab = úhel · mezerník = směr',
} as const;
/** Šikmá čára po prvním bodu. */
export const FREE_SECOND_HINT =
  'Šikmo: klik = 2. bod · délka číslem, Tab = úhel, Enter potvrdí · Shift = přes celou plochu · Esc zruší';

const SNAPS = 'přichytí se na rohy, střed, osu a hrany okna, hrany zón a dílů (Alt volně)';

export const DRAW_HINT = {
  divide: `${DIVIDE_HINT.v}; ${SNAPS}. Po kliku zpět Výběr (L = zamknout nástroj), Esc = Výběr.`,
  rect:
    'Plocha: táhni obdélník na stěně (např. kout sprchy, čtverec uprostřed); přichytí se na rohy, otvory, ' +
    'hrany zón a dílů (Alt volně); šířka, Tab, výška, Enter = přesně. Díl má vlastní typ a spárořez. Po tahu zpět Výběr, Esc = Výběr.',
} as const;
/** Stavový řádek nástroje Dělit podle směru (šikmo: `second` = čeká se na druhý bod). */
export function divideHint(dir: 'v' | 'h' | 'free', second = false): string {
  if (dir === 'free')
    return second ? FREE_SECOND_HINT : `${DIVIDE_HINT.free}; čára se protáhne k okrajům dílu.`;
  return `${DIVIDE_HINT[dir]}; číslo + Enter = vzdálenost od okraje dílu; ${SNAPS}. Po kliku zpět Výběr (L = zamknout nástroj), Esc = Výběr.`;
}

export const PART_HINT =
  'Díl plochy: klik vybere (Shift přidá další – Sloučit), pravé tlačítko = menu, štětec obarví, Delete zruší dělení.';
export const LINE_HINT =
  'Dělicí čára: klik vybere (kóty ve výkresu, poloha v panelu vpravo, Delete smaže), tah posune s přichycením, číslo + Enter přesně; šipky 10 mm.';
