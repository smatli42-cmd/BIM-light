// Výchozí nastavení nového elektro prvku (nástroj Elektro, E2a): typ, výška (null = výchozí výška typu)
// a označení. Stav rozhraní mimo model, jeden na session.
import { withElectroType, type Id } from '@bim-light/core';
import type { Session } from './session.ts';

export interface ElectroDefaults {
  typeId: Id | null;
  height: number | null;
  mark: string;
}

const states = new WeakMap<Session, ElectroDefaults>();

export function electroDefaults(s: Session): ElectroDefaults {
  let d = states.get(s);
  if (!d) {
    d = { typeId: null, height: null, mark: '' };
    states.set(s, d);
  }
  return d;
}

/** Typ nového prvku: zvolený, jinak první typ projektu (zásuvka z knihovny). */
export function electroTypeFor(s: Session): Id | null {
  const d = electroDefaults(s);
  if (d.typeId && withElectroType(s.model, d.typeId).electroTypes[d.typeId]) return d.typeId;
  return Object.keys(s.model.electroTypes)[0] ?? null;
}
