// Výchozí nastavení nového střešního okna (nástroj Střešní okno, návrh střešních oken 3.6): šablona nebo typ
// projektu, výška spodní hrany (null = z typu: madlo nahoře 1000, klika dole 1200), ukotvení, pole mezi
// krokvemi. Stav rozhraní mimo model, jeden na session.
import type { Vec2 } from '@bim-light/core';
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

/** Parametry roofWindow.place pro bod v půdorysu. */
export function roofWindowPlaceParams(s: Session, point: Vec2) {
  const d = roofWindowDefaults(s);
  const typed = s.model.windowTypes[d.type]?.roof ? { typeId: d.type } : { template: d.type };
  return {
    point,
    ...typed,
    storeyId: s.storeyId,
    anchor: d.anchor,
    fitRafters: d.fitRafters,
    ...(d.sill !== null ? { sill: d.sill } : {}),
  };
}
