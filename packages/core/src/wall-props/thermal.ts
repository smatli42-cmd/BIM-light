// Součinitel prostupu tepla stěny U [W/(m²·K)] ze skladby typu: 1 / (Rsi + Σ d/λ + Rse). Orientační hodnota bez
// tepelných mostů, kotev a kontaktních vrstev; odpory při přestupu podle ČSN 73 0540-3 (vodorovný tok). Chybí-li
// materiálu λ, nebo se skladba po výšce či délce mění, číslo by lhalo – hodnota je prázdná.
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallProperties } from './resolve.ts';

/** Odpor při přestupu tepla uvnitř a venku [m²·K/W]; vnitřní stěna má vnitřní na obou stranách. */
const RESISTANCE = { inside: 0.13, outside: 0.04 } as const;

export function wallUValue(m: Model, w: Wall): number | null {
  const bands = m.wallTypes[w.typeId]?.bands ?? [];
  const layers = bands[0]?.layers;
  if (bands.length !== 1 || !layers?.length || w.taper) return null;
  let r = RESISTANCE.inside + (wallProperties(m, w).isExternal ? RESISTANCE.outside : RESISTANCE.inside);
  for (const l of layers) {
    const lambda = m.materials[l.materialId]?.lambda;
    if (!lambda) return null;
    r += l.thickness / 1000 / lambda;
  }
  return 1 / r;
}
