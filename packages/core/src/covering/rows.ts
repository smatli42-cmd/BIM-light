// Úseky vodorovné přímky v ploše (hrana okapu, hrana mezi výškovými pásy stěny v pohledu).
import type { PlanePolygon } from './polygon.ts';

/** Úseky vodorovné přímky `y` uvnitř plochy (i s dírami). */
export function rowIntervals(region: readonly PlanePolygon[], y: number): [number, number][] {
  const xs = region
    .flatMap((g) => [g.outer, ...g.holes])
    .flatMap((r) =>
      r.flatMap((a, i) => {
        const b = r[(i + 1) % r.length] ?? a;
        return a.y > y === b.y > y ? [] : [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)];
      }),
    )
    .sort((a, b) => a - b);
  return xs.flatMap((x, i): [number, number][] =>
    i % 2 || xs[i + 1] === undefined ? [] : [[x, xs[i + 1] ?? x]],
  );
}
