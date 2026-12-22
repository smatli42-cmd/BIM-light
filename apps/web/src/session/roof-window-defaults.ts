// Výchozí nastavení nového střešního okna (nástroj Střešní okno, návrh střešních oken 3.6): šablona nebo typ
// projektu, výška spodní hrany (null = z bodu kliku: střed okna v bodě), ukotvení, pole mezi
// krokvemi. Stav rozhraní mimo model, jeden na session.
import type { Vec2 } from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

export interface RoofWindowDefaults {
  /** Klíč šablony (ROOF_WINDOW_TEMPLATES), nebo id typu projektu. */
  type: string;
  sill: number | null;
  anchor: 'height' | 'plan';
  fitRafters: boolean;
}

const states = new WeakMap<Session, RoofWindowDefaults>();

export function roofWindowDefaults(s: Session): RoofWindowDefaults {
  let d = states.get(s);
  if (!d) {
    d = { type: 'stresni-kyvne-78x118', sill: null, anchor: 'height', fitRafters: true };
    states.set(s, d);
  }
  return d;
}

/** Typ okna: klíč šablony, ze které už typ projektu vznikl, se nahradí tím typem (pole Typ ho ukáže). */
export function roofWindowTypeValue(s: Session, v: string): string {
  if (s.model.windowTypes[v]) return v;
  return Object.values(s.model.windowTypes).find((t) => t.roof && t.library?.itemId === v)?.id ?? v;
}

/** Parametry roofWindow.place pro bod kliku: střed okna v bodě (atPoint), SH z info boxu, když je zadaná. */
export function roofWindowPlaceParams(s: Session, point: Vec2) {
  const d = roofWindowDefaults(s);
  const type = roofWindowTypeValue(s, d.type);
  const typed = s.model.windowTypes[type]?.roof ? { typeId: type } : { template: type };
  return {
    point,
    ...typed,
    storeyId: s.storeyId,
    anchor: d.anchor,
    fitRafters: d.fitRafters,
    atPoint: true,
    ...(flag('editor-typu-okna-2') ? { status: s.options.newStatus } : {}),
    ...(d.sill !== null ? { sill: d.sill } : {}),
  };
}
