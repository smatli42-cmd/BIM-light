// Šňůra lemu (STAV-tvary-3d L): kruhová trubka po čáře na povrchu, středem na povrchu, takže je napůl zapuštěná.
import type { Vec3 } from '../covering/frame.ts';
import { outwardMesh, skin, type TriMesh } from '../mesh/index.ts';
import { lineDirections, resampled, simplified, type SurfaceLine } from '../mesh/surface-path.ts';
import { add, dist, dot, mix, sub, unit } from '../mesh/vec.ts';
import { angleOf, type Stop } from './centre-line.ts';
import { sectionOffset, stationsOf, type Station } from './path-frame.ts';

/** Stran průřezu šňůry. */
const SIDES = 8;
/** Krok čáry v průměrech, odchylka vynechaných bodů (mm) a nejvíc kol vyhlazení. */
const [STEP, SIMPLE, ROUNDS] = [1.2, 0.2, 12];

const nth = <T>(a: readonly T[], i: number) => a[i] as T;

/** Kde by se šňůra v ohybu přeložila přes sebe. */
function folds(line: SurfaceLine, r: number): boolean {
  const { points: pts, closed } = line;
  const half = lineDirections(line).map((q) => Math.tan(Math.min(1.4, angleOf(q.in, q.out) / 2)));
  return pts.some((p, i) => {
    if (!closed && i === pts.length - 1) return false;
    const k = (i + 1) % pts.length;
    return r * (nth(half, i) + nth(half, k)) > dist(p, nth(pts, k)) * 0.95;
  });
}

/** Osa šňůry: rovnoměrné body bez ostrých lomů (přes hranu tělesa se šňůra ohne). */
function axisOf(line: SurfaceLine, d: number): SurfaceLine {
  let own = resampled(line, Math.max(STEP * d, 3));
  for (let k = 0; k < ROUNDS && (k < 1 || folds(own, d / 2)); k++) {
    const { points: pts, closed } = own;
    const n = pts.length;
    const soft = pts.map((p, i) =>
      !closed && (!i || i === n - 1)
        ? p
        : mix(p, mix(nth(pts, (i + n - 1) % n), nth(pts, (i + 1) % n), 0.5), 0.5),
    );
    own = { ...own, points: soft };
  }
  const light = simplified(own, SIMPLE);
  return light.points.length > 3 && !folds(light, d / 2) ? light : own;
}

function stopsOf(line: SurfaceLine): Stop[] {
  const out = lineDirections(line).map((q, i): Stop => {
    const turn = angleOf(q.in, q.out);
    const mitre = turn > 1e-4 && {
      mitre: { to: unit(sub(q.out, q.in)), by: 1 / Math.cos(Math.min(1.4, turn / 2)) },
    };
    return { p: nth(line.points, i), t: unit(add(q.in, q.out)), sharp: false, ...mitre };
  });
  return line.closed ? [...out, nth(out, 0)] : out;
}

/** Natočení, o které se soustava po obejití uzavřené čáry pootočí (rozdělí se rovnoměrně po délce). */
function twist(all: readonly Station[]): number {
  const [a, b] = [nth(all, 0), nth(all, all.length - 1)];
  return Math.atan2(dot(b.v, a.u), dot(b.v, a.v));
}

/** Síť šňůry průměru d; null = čára nemá délku. */
export function cordMesh(line: SurfaceLine, d: number): { mesh: TriMesh; axis: SurfaceLine } | null {
  const axis = axisOf(line, d);
  if (axis.points.length < (axis.closed ? 3 : 2)) return null;
  const all = stationsOf(stopsOf(axis)) as Station[];
  const total = nth(all, all.length - 1).s;
  if (total < d) return null;
  const spare = axis.closed ? twist(all) : 0;
  const own = axis.closed ? all.slice(0, -1) : all;
  const points: Vec3[] = own.flatMap((q) =>
    Array.from({ length: SIDES }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5)) / SIDES + (spare * q.s) / total;
      return add(q.p, sectionOffset(q, { x: (d / 2) * Math.cos(a), y: (d / 2) * Math.sin(a) }));
    }),
  );
  const rings = own.map((_, k) => Array.from({ length: SIDES }, (_, i) => k * SIDES + i));
  const disc = Array.from({ length: SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / SIDES;
    return { x: Math.cos(a), y: Math.sin(a) };
  });
  const triangles = skin(points, rings, axis.closed ? 'wrap' : { start: disc, end: disc });
  return { mesh: outwardMesh({ points, triangles, edges: [] }), axis };
}
