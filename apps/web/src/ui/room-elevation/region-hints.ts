// Nápověda nástrojů dělení ploch do stavového řádku okna výkresu obkladu (rozděleno z region-input.ts).

export const DRAW_HINT = {
  divide:
    'Dělit: klikni do dílu nebo pásu zóny – čára přes díl pod kurzorem (mezerník = svisle / vodorovně, ' +
    'Shift = přes celou plochu); přichytí se na rohy, střed, osu a hrany okna, hrany zón a dílů (Alt volně). ' +
    'Po kliku zpět Výběr (L = zamknout nástroj), Esc = Výběr.',
  rect:
    'Plocha: táhni obdélník na stěně (např. kout sprchy, čtverec uprostřed); přichytí se na rohy, otvory, ' +
    'hrany zón a dílů (Alt volně). Díl má vlastní typ a spárořez. Po tahu zpět Výběr, Esc = Výběr.',
} as const;
export const PART_HINT =
  'Díl plochy: klik vybere (Shift přidá další – Sloučit), pravé tlačítko = menu, štětec obarví, Delete zruší dělení.';
export const LINE_HINT =
  'Dělicí čára: klik vybere (kóty ve výkresu, poloha v panelu vpravo, Delete smaže), tah posune s přichycením.';
