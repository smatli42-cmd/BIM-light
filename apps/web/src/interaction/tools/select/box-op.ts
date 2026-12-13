// Výběr rámečkem – co udělá s výběrem (pravidla-interakce: Výběr; připomínka uživatele 2026-12-13): bez klávesy
// nahradí, Shift přidá, Ctrl odebere. Jedno pravidlo pro půdorys (BoxMode) i papír (editor razítka, výkres).
import type { PickIds } from '@bim-light/core';
import type { Selection } from '../../../session/selection.ts';

export type BoxOp = 'replace' | 'add' | 'remove';

export const boxOpOf = (shift: boolean, ctrl: boolean): BoxOp =>
  ctrl ? 'remove' : shift ? 'add' : 'replace';

/** Použije výsledek rámečku na výběr; `moved` false = jen klik do prázdna (bez klávesy výběr zruší). */
export function applyBoxPick(sel: Selection, got: PickIds | null, op: BoxOp) {
  if (!got) return void (op === 'replace' && sel.clear());
  if (op === 'add') sel.add(got);
  else if (op === 'remove') sel.remove(got);
  else sel.setKinds(got);
}
