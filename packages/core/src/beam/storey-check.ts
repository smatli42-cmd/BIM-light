// Upozornění „trám leží daleko mimo své podlaží“ (požadavek uživatele 2026-11-28): např. podlaží Krov
// založené ve výšce 0 a krov o 6 m výš – výšky v info boxu jsou pak nesrozumitelné. Návrh: nastavit
// výšku podlaží na horní líc nejvyššího stropu pod ním (strop jiného podlaží nad úrovní tohoto podlaží).
import type { Model } from '../model/types.ts';
import { storeyFixProblem } from '../model/storey-use.ts';
import { slabLevels } from '../slab/geometry.ts';
import { isStructural } from '../slab/types.ts';
import type { Beam } from './types.ts';

/** Trám je o víc než konstrukční výšku podlaží + 1,5 m nad ním (nebo 0,5 m pod ním). */
export function beamOffStorey(m: Model, b: Beam): boolean {
  const h = m.storeys[b.storeyId]?.height ?? 3000;
  const zs = [b.start.z, b.end.z];
  return Math.min(...zs) > h + 1500 || Math.min(...zs) < -500;
}

/**
 * Výška podlaží podle stropu pod trámem mimo podlaží: horní líc nejvyšší nosné desky jiného podlaží, který leží
 * nad úrovní podlaží trámu a pod trámem (podlaží Krov ve výšce 0, strop 2.NP v 6,25 m → 6250); null = není co
 * nastavit (i když je na podlaží něco, co stojí na jeho podlaze – úroveň je pak skutečná).
 */
export function storeyElevationFromSlabBelow(m: Model, b: Beam): number | null {
  const st = m.storeys[b.storeyId];
  if (!st || storeyFixProblem(m, st.id)) return null;
  const low = st.elevation + Math.min(b.start.z, b.end.z);
  const tops = Object.values(m.elements).flatMap((e) =>
    e.category === 'slab' && e.storeyId !== st.id && isStructural(e) ? [slabLevels(m, e).top] : [],
  );
  // Pata trámu smí být ve skladbě stropu (méně než 0,5 m – tam už trám není „pod podlažím“).
  const above = tops.filter((z) => z > st.elevation + 1 && z <= low + 500);
  return above.length ? Math.round(Math.max(...above)) : null;
}
