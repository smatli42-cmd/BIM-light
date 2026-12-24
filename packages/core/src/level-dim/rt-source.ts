// Rostlý terén (RT) kóty u nároží: číslo zadané ručně, nebo výška z terénu projektu (navrh-teren T1b 6). Zadané
// číslo = ručně, prázdné = z terénu; po výměně podkladu se tak hodnota z terénu přepočítá sama.
import type { Model } from '../model/types.ts';
import { heightAtLocal } from '../terrain/height.ts';
import { planLevelPoint, type PlanLevelDimension } from './plan.ts';

export type RtSource = 'terrain' | 'manual';
export const RT_SOURCES: readonly RtSource[] = ['terrain', 'manual'];

export const rtSourceOf = (d: Pick<PlanLevelDimension, 'rt'>): RtSource =>
  d.rt === null || d.rt === undefined ? 'terrain' : 'manual';

/** Výška terénu projektu pod kótovaným bodem (celé mm k ±0,000); bez terénu a mimo něj null. */
export function terrainUnder(m: Model, d: PlanLevelDimension): number | null {
  const t = m.site?.terrain;
  const z = t ? heightAtLocal(t, m.project.georef, planLevelPoint(m, d)) : null;
  return z === null ? null : Math.round(z);
}

/** Hodnota RT nebo UT kóty terénu; null = neznámá („?“). Upravený terén je zatím vždy ručně. */
export function markZ(m: Model, d: PlanLevelDimension, which: 'rt' | 'ut'): number | null {
  return which === 'ut' ? (d.ut ?? null) : (d.rt ?? terrainUnder(m, d));
}
