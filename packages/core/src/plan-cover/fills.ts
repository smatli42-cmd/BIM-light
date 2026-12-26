// Výplně a šrafy značek pod vyšším kusem: odečte se to, co je zakrývá. Výška výplně je v každém místě výška
// dílu kusu pod ní (sedák níž než deska, opěradlo výš), ne výška celého kusu.
import { keyhole, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { areaOf, overlap, without, withoutAll } from './areas.ts';
import type { Rules } from './split.ts';
import { boxesMeet, boxOf, type CoverPart } from './types.ts';

export type AreaPrimitive = Extract<Primitive, { kind: 'fill' | 'hatch' }>;

/** Stejně vysoké díly se nezakrývají (mm). */
const HIGHER = 0.5;

/** Kde je díl `x` výš než díl `o` kusu. */
function higherThan(x: CoverPart, o: CoverPart): readonly PlanePolygon[] {
  if (o.above) return withoutAll(areaOf(x), o.above(x.top - HIGHER));
  if (x.top <= o.top + HIGHER) return [];
  return x.above ? x.above(o.top + HIGHER) : areaOf(x);
}

/** Část plochy, kterou zakryje stejně postavený díl `x`: po dílech kusu od nejvyššího, zbytek mimo tělesa celý. */
function hiddenBy(area: readonly PlanePolygon[], x: CoverPart, own: readonly CoverPart[]): PlanePolygon[] {
  let rest = overlap(area, x);
  const hidden: PlanePolygon[] = [];
  for (const o of own) {
    if (!rest.length) return hidden;
    if (!boxesMeet(o.box, x.box)) continue;
    const here = overlap(rest, o);
    if (!here.length) continue;
    rest = without(rest, o);
    for (const h of higherThan(x, o)) hidden.push(...overlap(here, { rings: [h.outer, ...h.holes] }));
  }
  return [...hidden, ...rest];
}

/** Viditelné části výplně nebo šrafy; nezakrytá zůstane beze změny. */
export function visibleArea<T extends AreaPrimitive>(f: T, rank: number, q: Rules): T[] {
  const box = boxOf(f.polygon);
  const own = [...q.own].sort((a, b) => b.top - a.top);
  const all: PlanePolygon[] = [{ outer: f.polygon, holes: [] }];
  const hidden = q.overs.flatMap((o) =>
    o.parts
      .filter((x) => boxesMeet(x.box, box))
      .flatMap((x) => (o.piece.rank > rank ? overlap(all, x) : hiddenBy(all, x, own))),
  );
  return hidden.length ? withoutAll(all, hidden).map((a) => ({ ...f, polygon: keyhole(a) })) : [f];
}
