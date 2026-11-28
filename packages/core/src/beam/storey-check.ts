// Upozornění „trám leží daleko mimo své podlaží“ (požadavek uživatele 2026-11-28): např. podlaží Krov
// založené ve výšce 0 a krov o 6 m výš – výšky v info boxu jsou pak nesrozumitelné. Návrh: nastavit
// výšku podlaží na horní líc nejvyššího stropu pod ním (strop jiného podlaží nad úrovní tohoto podlaží).
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Beam } from './types.ts';

/** Trám je o víc než konstrukční výšku podlaží + 1,5 m nad ním (nebo 0,5 m pod ním). */
export function beamOffStorey(m: Model, b: Beam): boolean {
  const h = m.storeys[b.storeyId]?.height ?? 3000;
  const zs = [b.start.z, b.end.z];
  return Math.min(...zs) > h + 1500 || Math.min(...zs) < -500;
}

/**
 * Výška podlaží podle stropu pod ním: horní líc nejvyšší nosné desky jiného podlaží, který leží nad úrovní
 * tohoto podlaží (podlaží Krov ve výšce 0, strop 2.NP v 6,25 m → 6250); null = není co nastavit.
 */
export function storeyElevationFromSlabBelow(m: Model, storeyId: string): number | null {
  const st = m.storeys[storeyId];
  if (!st) return null;
  const tops = Object.values(m.elements).flatMap((e) =>
    e.category === 'slab' && e.storeyId !== storeyId && e.slabFunction === 'structure'
      ? [slabLevels(m, e).top]
      : [],
  );
  const above = tops.filter((z) => z > st.elevation + 1);
  return above.length ? Math.round(Math.max(...above)) : null;
}
