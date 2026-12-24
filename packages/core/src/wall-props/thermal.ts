// Součinitel prostupu tepla stěny U [W/(m²·K)] ze skladby typu – stejný výpočet jako editor typů
// (composition/thermal.ts). Orientační hodnota bez tepelných mostů, kotev a kontaktních vrstev. Chybí-li materiálu
// λ, nebo se skladba po délce mění, číslo by lhalo – hodnota je prázdná. Výškové pásy (sokl a hlavní pás) se
// průměrují podle výšky, kterou ve stěně zabírají (rovnoběžné toky tepla).
import { thermalOf } from '../composition/thermal.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { wallProperties } from './resolve.ts';

export function wallUValue(m: Model, w: Wall): number | null {
  const bands = m.wallTypes[w.typeId]?.bands ?? [];
  if (!bands.length || w.taper) return null;
  const place = wallProperties(m, w).isExternal ? 'wall-external' : 'wall-internal';
  const uOf = (layers: readonly WallLayer[]) => {
    const { u, missing } = thermalOf(layers, m.materials, place);
    return layers.length && !missing.length ? u : null;
  };
  const only = bands[0]?.layers ?? [];
  if (bands.length === 1) return uOf(only);
  const parts = wallHeight(m, w).bands.map((b, i) => ({
    h: b.top - b.bottom,
    u: uOf(bands[i]?.layers ?? []),
  }));
  const total = parts.reduce((s, p) => s + p.h, 0);
  if (total <= 0 || parts.some((p) => p.u === null)) return null;
  return parts.reduce((s, p) => s + (p.u ?? 0) * p.h, 0) / total;
}
