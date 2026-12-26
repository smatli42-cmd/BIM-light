// Výchozí nastavení nového předmětu (nástroj Předmět, volný nábytek P1): šablona, typ (null = typ šablony
// v projektu, jinak nový) a natočení čela. Stav rozhraní mimo model, jeden na session.
import {
  sourceKey,
  type Id,
  type ItemParams,
  type ItemType,
  type Model,
  type Seating,
} from '@bim-light/core';
import type { Session } from './session.ts';

export interface ItemDefaults {
  /** Klíč vestavěné šablony, nebo id vlastní šablony projektu (PS2). */
  template: string;
  typeId: Id | null;
  rotation: number;
  /** Osazení do desky vybrané před vložením; null = podle typu (základ 19). */
  seating: Seating | null;
  /** Míry kusu změněné před vložením; platí jen pro šablonu, u které vznikly. */
  own?: { readonly template: string; readonly typeId: Id | null; readonly params: ItemParams } | null;
}

/** Míry změněné před vložením; po výměně šablony nebo typu už neplatí. */
export const ownParams = (d: ItemDefaults): ItemParams =>
  d.own?.template === d.template && d.own.typeId === d.typeId ? d.own.params : {};

/** Typ, ze kterého nový kus vznikne: zvolený, jinak první typ šablony v projektu (undefined = vznikne nový). */
export const newItemType = (m: Model, d: ItemDefaults): ItemType | undefined =>
  (d.typeId ? m.itemTypes[d.typeId] : undefined) ??
  Object.values(m.itemTypes).find((x) => sourceKey(x.source) === d.template);

const states = new WeakMap<Session, ItemDefaults>();

export function itemDefaults(s: Session): ItemDefaults {
  let d = states.get(s);
  if (!d) {
    d = { template: 'chair', typeId: null, rotation: 0, seating: null };
    states.set(s, d);
  }
  return d;
}
