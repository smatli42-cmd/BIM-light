// Výběr automatických kót v editoru skříně (připomínka uživatele – kóty 5): klik na číslo kótu vybere,
// Ctrl / Shift přidá další; Delete vybrané smaže (cabinet.hideAutoDims – zůstanou smazané i po přestavbě).
// Jen stav rozhraní.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

let picked: { cabinetId: Id; keys: readonly string[] } | null = null;

export const pickedAutoDimsOf = (id: Id): readonly string[] => (picked?.cabinetId === id ? picked.keys : []);

/** Vybere kótu `key` (add = přidat / ubrat z výběru); null = zrušit výběr. */
export function pickAutoDim(s: Session, id: Id, key: string | null, add = false) {
  const cur = pickedAutoDimsOf(id);
  if (!key) picked = null;
  else if (!add) picked = { cabinetId: id, keys: [key] };
  else
    picked = {
      cabinetId: id,
      keys: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key],
    };
  s.changed();
}

/** Smaže vybrané automatické kóty; vrací, jestli nějaké byly. */
export function deletePickedAutoDims(s: Session, id: Id): boolean {
  const keys = pickedAutoDimsOf(id);
  picked = null;
  if (!keys.length) return false;
  return s.run('cabinet.hideAutoDims', { cabinetId: id, keys: [...keys] }).ok;
}

export function resetAutoDimPick() {
  picked = null;
}
