// Výchozí nastavení nového předmětu (nástroj Předmět, volný nábytek P1): šablona, typ (null = typ šablony
// v projektu, jinak nový) a natočení čela. Stav rozhraní mimo model, jeden na session.
import type { Id, ItemParams, Seating } from '@bim-light/core';
import type { Session } from './session.ts';

export interface ItemDefaults {
  /** Klíč vestavěné šablony, nebo id vlastní šablony projektu (PS2). */
  template: string;
  typeId: Id | null;
  rotation: number;
  /** Osazení do desky vybrané před vložením; null = podle typu (základ 19). */
  seating: Seating | null;
  /** Míry kusu změněné před vložením; platí jen pro šablonu, u které vznikly. */
  own?: { readonly template: string; readonly params: ItemParams } | null;
}

const states = new WeakMap<Session, ItemDefaults>();

export function itemDefaults(s: Session): ItemDefaults {
  let d = states.get(s);
  if (!d) {
    d = { template: 'chair', typeId: null, rotation: 0, seating: null };
    states.set(s, d);
  }
  return d;
}
