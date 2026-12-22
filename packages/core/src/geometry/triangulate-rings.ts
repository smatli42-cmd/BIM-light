// Rozklad mnohoúhelníku s dírami na trojúhelníky (knihovna earcut, licence ISC).
import earcut from 'earcut';
import type { Vec2 } from './vec.ts';

/** Prstenec bez zopakovaného prvního bodu na konci. */
function open(r: readonly Vec2[]): readonly Vec2[] {
  const [a, z] = [r[0], r[r.length - 1]];
  return a && z && r.length > 2 && a.x === z.x && a.y === z.y ? r.slice(0, -1) : r;
}

/** Trojice indexů bodů: obrys, pak díry za sebou. */
export function triangulateShape(
  outer: readonly Vec2[],
  holes: readonly (readonly Vec2[])[] = [],
): [number, number, number][] {
  const rings = [outer, ...holes].map(open);
  const data = rings.flatMap((r) => r.flatMap((p) => [p.x, p.y]));
  let start = 0;
  const starts = rings.map((r) => (start += r.length) - r.length).slice(1);
  const flat = earcut(data, starts.length ? starts : undefined);
  const out: [number, number, number][] = [];
  for (let i = 0; i + 2 < flat.length; i += 3)
    out.push([flat[i] as number, flat[i + 1] as number, flat[i + 2] as number]);
  return out;
}
