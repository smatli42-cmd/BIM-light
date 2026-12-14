// Výchozí nastavení nové skříně (nástroj Skříň, návrh nábytku N1): rozměry a parametry pomůcky korpus;
// výchozí prázdný korpus – police, dvířka a zásuvky se přidají v editoru (připomínka uživatele 2026-12-11).
// Stav rozhraní mimo model, jeden na session.
import type { Session } from './session.ts';

export interface CabinetDefaults {
  width: number;
  height: number;
  depth: number;
  plinth: number;
  shelves: number;
  doors: 0 | 1 | 2;
  mark: string;
  /** Vybraná skříň z vlastní knihovny (Moje skříně, id položky); null = nová skříň z rozměrů. */
  library: string | null;
}

const states = new WeakMap<Session, CabinetDefaults>();

export function cabinetDefaults(s: Session): CabinetDefaults {
  let d = states.get(s);
  if (!d) {
    d = { width: 800, height: 2000, depth: 600, plinth: 80, shelves: 0, doors: 0, mark: '', library: null };
    states.set(s, d);
  }
  return d;
}
