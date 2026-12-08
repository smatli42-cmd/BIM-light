// Nápověda nástrojů dělení ploch do stavového řádku okna výkresu obkladu (rozděleno z region-input.ts).

export const DRAW_HINT = {
  divide:
    'Dělit: klikni do dílu nebo pásu zóny – čára přes díl pod kurzorem (mezerník = svisle / vodorovně, ' +
    'Shift = přes celou plochu); přichytí se na rohy, střed, osu a hrany okna, hrany zón a dílů (Alt volně). ' +
    'Esc konec.',
  rect:
    'Plocha: táhni obdélník na stěně (např. kout sprchy, čtverec uprostřed); přichytí se na rohy, otvory, ' +
    'hrany zón a dílů (Alt volně). Díl má vlastní typ a vlastní počátek spárořezu. Esc konec.',
} as const;
export const PART_HINT =
  'Díl plochy: klik vybere (Shift přidá další – Sloučit), pravé tlačítko = menu, typ z lišty = štětec, Delete zruší dělení.';
export const LINE_HINT =
  'Dělicí čára: táhni ji (posune hranici dílů); zruší ji Zrušit dělení dílu (info box, menu, Delete).';
