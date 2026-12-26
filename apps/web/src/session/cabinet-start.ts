// Výchozí korpus nové skříně: Prázdný korpus v přehledu nábytku a vložení šablony z okna Knihovna.
// Jen data bez importů – načítají je i nástroje půdorysu.
export interface CabinetForm {
  width: number;
  height: number;
  depth: number;
  thickness: number;
  plinthOn: boolean;
  plinth: number;
  /** Předsazený sokl (přes celou šířku, líc v líci dvířek / korpusu – STAV-nabytek 83). */
  plinthFlush: boolean;
  back: boolean;
}

export const CABINET_START: CabinetForm = {
  width: 800,
  height: 2000,
  depth: 600,
  thickness: 18,
  plinthOn: true,
  plinth: 80,
  plinthFlush: false,
  back: true,
};
