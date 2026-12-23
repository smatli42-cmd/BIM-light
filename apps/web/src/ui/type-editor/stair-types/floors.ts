// Skladba podlahy pod nástupem a výstupem pro náhled a volbu „podle skladby“: z prvního schodiště typu, jinak vzorová.
import {
  isBearing,
  stairGeometry,
  typeParts,
  type Model,
  type SampleFloors,
  type StairType,
} from '@bim-light/core';
import { endOf } from './stair-fields.ts';

/** Běžná skladba podlahy (mm), když typ žádné schodiště nemá. */
const FLOOR = 120;

export const stairsOf = (m: Model, typeId: string) =>
  Object.values(m.stairs).filter((s) => s.typeId === typeId);

function measured(m: Model, t: StairType) {
  for (const s of stairsOf(m, t.id)) {
    const g = stairGeometry(m, s);
    if (typeof g !== 'string' && (g.floors.foot || g.floors.head)) return g.floors;
  }
  return null;
}

export function floorsOf(m: Model, t: StairType): SampleFloors {
  const real = measured(m, t);
  const bearing = typeParts(t).find(isBearing);
  const at = (side: 'foot' | 'head') => {
    const end = bearing ? endOf(bearing, side) : null;
    return real?.[side]?.depth ?? (end && !end.auto && end.depth > 0 ? end.depth : FLOOR);
  };
  return { foot: at('foot'), head: at('head') };
}
