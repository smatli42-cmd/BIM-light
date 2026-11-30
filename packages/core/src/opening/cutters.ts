// Výřez otvoru jako svislé hranoly (3D tělesa stěn, řez): běžný otvor = jeden hranol přes výšku otvoru,
// okno / dveře s tvarem nebo ostěním = pásy po výšce (window/cut.ts).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { fillCutters } from '../window/cut.ts';
import { fillCuts3d, type FillCuts3d } from '../window/cut-3d.ts';
import { openingFootprint } from './footprint.ts';
import { openingLevels } from './geometry.ts';
import type { Opening } from './types.ts';

export interface OpeningCutter {
  readonly footprint: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
}

export function openingCutters(model: Model, o: Opening, wall: Wall): OpeningCutter[] {
  return (
    fillCutters(model, o) ?? [
      { footprint: openingFootprint(model, o, wall), ...openingLevels(model, o, wall) },
    ]
  );
}

/**
 * Výřez otvoru pro 3D: hranoly a u okna s obloukem / kruhem / šikmým nadpražím výplně koutů z vrstev
 * stěny (hladký líc místo schodů, window/cut-3d.ts).
 */
export function openingCuts3d(model: Model, o: Opening, wall: Wall): FillCuts3d {
  return (
    fillCuts3d(model, o) ?? {
      cutters: [{ footprint: openingFootprint(model, o, wall), ...openingLevels(model, o, wall) }],
      fillers: [],
    }
  );
}
