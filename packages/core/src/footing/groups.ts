// Stejné základy: patky a pasy, které má popisek a výkaz základů jednou (typ, označení, rozměry, výšky; u pasů zvlášť
// obvodové a vnitřní – maketa V1 má popis u obou).
import type { Model } from '../model/types.ts';
import { wallPlace } from './candidates.ts';
import type { FootingSolved } from './foundation.ts';
import { footingMark } from './resolve.ts';

/** Pas pod vnitřní nosnou stěnou. */
export const isInnerStrip = (m: Model, s: FootingSolved): boolean =>
  !s.pad && !!s.wall && wallPlace(m, s.wall) === 'střední';

/** Klíč shody; výšky na celé mm. */
function footingGroupKey(m: Model, s: FootingSolved): string {
  const { footing: f, type } = s;
  const sizes = s.pad
    ? Object.values(s.pad.sizes).flatMap((x) => [x.width, x.length])
    : Object.values(s.widths);
  const heights = [s.range.top, ...s.segments.map((x) => x.bottom)];
  return [
    f.storeyId,
    f.status,
    f.variant.kind,
    type.id,
    footingMark(m, f),
    isInnerStrip(m, s),
    ...[...sizes, ...heights].map(Math.round),
  ].join('|');
}

/** Skupiny stejných základů v pořadí, v jakém jsou v projektu. */
export function footingGroups(m: Model, all: readonly FootingSolved[]): FootingSolved[][] {
  const out = new Map<string, FootingSolved[]>();
  for (const s of all) {
    const key = footingGroupKey(m, s);
    out.set(key, [...(out.get(key) ?? []), s]);
  }
  return [...out.values()];
}
