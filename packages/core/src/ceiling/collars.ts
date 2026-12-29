// Kleštiny krovu nad podhledem v podkroví (P10): vodorovná část se zavěšuje na ně, ne až na krokve u hřebene.
import type { PlanePolygon } from '../covering/polygon.ts';
import { beamAxis, beamSection } from '../beam/geometry.ts';
import type { Model } from '../model/types.ts';
import { insidePolys, lerp } from './segments.ts';
import type { Ceiling } from './types.ts';

/** Nejnižší spodní hrana kleštin nad plochou, nad ±0,000 (mm); null = v krovu tu žádné nejsou. */
export function collarBottom(
  m: Model,
  c: Pick<Ceiling, 'storeyId' | 'status'>,
  plan: readonly PlanePolygon[],
  floor: number,
): number | null {
  const lows = Object.values(m.elements).flatMap((e) => {
    if (e.category !== 'beam' || e.role !== 'collar') return [];
    if ((e.status === 'demolished') !== (c.status === 'demolished') || e.variant.kind !== 'main') return [];
    const { a, b } = beamAxis(m, e);
    const z = (a.z + b.z) / 2 - beamSection(m, e).height / 2;
    const over = [0.3, 0.5, 0.7].some((t) => insidePolys(lerp(a, b, t), plan));
    return over && z > floor ? [z] : [];
  });
  return lows.length ? Math.min(...lows) : null;
}
