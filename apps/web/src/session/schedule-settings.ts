// Nastavení vedle tabulky výkazu: který výkaz ho má v kterém okně otevřené. Výkaz se otevírá se zavřeným
// nastavením (na malé obrazovce by zakrylo sloupce); otevřené ho má jen právě založený výkaz (nový nemá filtry
// ani sloupce podle přání). Stav obrazovky, ne data projektu.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

const state = new WeakMap<Session, Map<number, Id>>();

/** Má okno `index` u výkazu otevřené nastavení? */
export const settingsShown = (s: Session, index: number, id: Id): boolean => state.get(s)?.get(index) === id;

export function showSettings(s: Session, index: number, id: Id, on: boolean) {
  const open = state.get(s) ?? new Map<number, Id>();
  if (on) open.set(index, id);
  else open.delete(index);
  state.set(s, open);
  s.changed();
}
