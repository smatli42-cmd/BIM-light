// Kolik materiálu vrstvy stěny zabere kastlík stínění (návrh venkovních žaluzií, příklad 9): výkaz vrstev odečte jen
// objem, plocha obkladu ani izolace se nemění. Izolace jiného materiálu za kastlíkem do vrstvy také nepatří.
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import type { Wall } from '../../wall/types.ts';
import { shadingSetting } from './setting.ts';

/** Objem (mm³), který kastlík ubere vrstvě `layer` mezi výškami `bottom` a `top` nad ±0,000. */
export function boxVolumeIn(
  model: Model,
  wall: Wall,
  o: Opening,
  layer: number,
  [bottom, top]: readonly [number, number],
): number {
  if (!shadingSetting(model, o)) return 0;
  const r = openingReveal(model, o, wall);
  const b = r?.shading;
  if (!b?.cuts || !r?.layers[layer]) return 0;
  const [v0, v1] = r.range(layer);
  const back = b.values.materialId ? b.core : b.depth[1];
  const deep = Math.min(v1, back) - Math.max(v0, b.depth[0]);
  const from = r.place.bottom;
  const high = Math.min(from + b.top, top) - Math.max(from + b.bottom, bottom);
  return deep > 0 && high > 0 ? (b.length[1] - b.length[0]) * high * deep : 0;
}
