// Výchozí nastavení nové 2D kresby (info box nástrojů Čára, Řetězová čára, Oblouk, Kružnice, Obdélník, Šrafa):
// pero, typ čáry, barva, šrafa a metody. Stav rozhraní mimo model, jeden na session (jako u střechy).
import type { LineType } from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

export type ArcMethod = '3pt' | 'center';
export type CircleMethod = 'center' | '3pt';
export type RectMethod = '2pt' | 'rotated';
export type HatchMethod = 'polygon' | 'rect' | 'rotated';

export interface DraftDefaults {
  /** Číslo pera (tloušťka); null = Podle stylu. */
  pen: number | null;
  lineType: LineType;
  /** Vlastní barva čáry; null = z grafiky. */
  color: string | null;
  /** Šrafa z knihovny; null = jen výplň. */
  hatchId: string | null;
  hatchPen: number;
  fillColor: string | null;
  outline: boolean;
  arc: ArcMethod;
  circle: CircleMethod;
  rect: RectMethod;
  hatch: HatchMethod;
}

const states = new WeakMap<Session, DraftDefaults>();

export function draftDefaults(s: Session): DraftDefaults {
  let d = states.get(s);
  if (!d) {
    d = {
      // ED2 (návrh Editor 2D -2, 4.5): poprvé 0,25 mm (pero 3 řady ISO), pak naposledy použitá (Archicad).
      pen: flag('ed2') ? 3 : 1,
      lineType: 'solid',
      color: null,
      hatchId: 'hatch.obecne',
      hatchPen: 1,
      fillColor: null,
      outline: true,
      arc: '3pt',
      circle: 'center',
      rect: '2pt',
      hatch: 'polygon',
    };
    states.set(s, d);
  }
  return d;
}
