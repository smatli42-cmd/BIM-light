// Součinitel prostupu tepla stěny U [W/(m²·K)] ze skladby typu – stejný výpočet jako editor typů
// (composition/thermal.ts). Orientační hodnota bez tepelných mostů, kotev a kontaktních vrstev. Chybí-li materiálu
// λ, nebo se skladba po výšce či délce mění, číslo by lhalo – hodnota je prázdná.
import { thermalOf } from '../composition/thermal.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallProperties } from './resolve.ts';

export function wallUValue(m: Model, w: Wall): number | null {
  const bands = m.wallTypes[w.typeId]?.bands ?? [];
  const layers = bands[0]?.layers;
  if (bands.length !== 1 || !layers?.length || w.taper) return null;
  const place = wallProperties(m, w).isExternal ? 'wall-external' : 'wall-internal';
  const { u, missing } = thermalOf(layers, m.materials, place);
  return missing.length ? null : u;
}
