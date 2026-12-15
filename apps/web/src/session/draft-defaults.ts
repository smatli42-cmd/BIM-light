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
  /** Číslo pera (tloušťka); null = Dle hladiny. */
  pen: number | null;
  /** null = Dle hladiny (ED2b). */
  lineType: LineType | null;
  /** Vlastní barva čáry; null = Dle hladiny. */
  color: string | null;
  /** Aktuální hladina nové kresby (ED2b, skupina anotací); null = výchozí (Kresba 2D / pohledu). */
  layerId: string | null;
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
    // ED2b: nová kresba je Dle hladiny (AutoCAD ByLayer); bez ed2b poprvé 0,25 mm (ED2, pero 3 řady ISO),
    // pak naposledy použitá (Archicad).
    const byLayer = flag('ed2b');
    d = {
      pen: byLayer ? null : 3,
      lineType: byLayer ? null : 'solid',
      color: null,
      layerId: null,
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
