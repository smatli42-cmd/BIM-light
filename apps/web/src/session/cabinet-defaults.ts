// Výchozí nastavení nové skříně (nástroj Skříň, návrh nábytku N1): rozměry a parametry pomůcky korpus.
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
}

const states = new WeakMap<Session, CabinetDefaults>();

export function cabinetDefaults(s: Session): CabinetDefaults {
  let d = states.get(s);
  if (!d) {
    d = { width: 800, height: 2000, depth: 600, plinth: 80, shelves: 3, doors: 2, mark: '' };
    states.set(s, d);
  }
  return d;
}
