// Výchozí nastavení nového předmětu (nástroj Předmět, volný nábytek P1): šablona, typ (null = typ šablony
// v projektu, jinak nový) a natočení čela. Stav rozhraní mimo model, jeden na session.
import type { Id, ItemTemplateId } from '@bim-light/core';
import type { Session } from './session.ts';

export interface ItemDefaults {
  template: ItemTemplateId;
  typeId: Id | null;
  rotation: number;
}

const states = new WeakMap<Session, ItemDefaults>();

export function itemDefaults(s: Session): ItemDefaults {
  let d = states.get(s);
  if (!d) {
    d = { template: 'chair', typeId: null, rotation: 0 };
    states.set(s, d);
  }
  return d;
}
