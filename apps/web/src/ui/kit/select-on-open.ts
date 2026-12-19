// Pole hodnoty kóty (standard ručního kreslení 2.6, pokyn uživatele 2026-12-19): po otevření je číslo celé
// označené, první napsaná číslice ho přepíše (Revit, Archicad). Jedno pro všechny kóty v programu.

/** Zaostří pole a označí celou hodnotu; jako `ref={selectOnOpen}` nebo z efektu při otevření. */
export function selectOnOpen(el: HTMLInputElement | null | undefined): void {
  if (!el) return;
  el.focus();
  el.select();
}
