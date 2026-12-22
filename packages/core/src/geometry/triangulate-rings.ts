// Rozklad mnohoúhelníku s dírami na trojúhelníky (knihovna earcut, licence ISC – stejný postup má three.js, takže
// 3D okno i kresba ve výkrese dělí plochu stejně).
import earcut from 'earcut';

export type Pair = readonly [number, number];

/** Trojice indexů bodů (obrys, pak díry za sebou); prstence bez zopakovaného prvního bodu. */
export function triangulateRings(
  outer: readonly Pair[],
  holes: readonly (readonly Pair[])[] = [],
): [number, number, number][] {
  const data = [outer, ...holes].flatMap((r) => r.flatMap(([x, y]) => [x, y]));
  let start = outer.length;
  const holeAt = holes.map((h) => (start += h.length) - h.length);
  const flat = earcut(data, holeAt.length ? holeAt : undefined);
  const out: [number, number, number][] = [];
  for (let i = 0; i + 2 < flat.length; i += 3)
    out.push([flat[i] as number, flat[i + 1] as number, flat[i + 2] as number]);
  return out;
}
