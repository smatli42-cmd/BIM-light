// Povrch a hrany těles kaslíku pro 3D: kde vrstva pokračuje dalším dílem ve stejné rovině, je mezi nimi jen šev. Čára ani
// vnitřní stěna tam nepatří, vrstva je ve 3D jeden kus.
import type { Vec3 } from '../covering/frame.ts';
import { difference, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { TriMesh } from '../mesh/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { atBox, toBox, type BoxFrame } from './hull.ts';

/** Díl vrstvy: průřez a rozsah po délce. */
export interface Bar {
  readonly shape: readonly Vec2[];
  readonly s0: number;
  readonly s1: number;
}
type Line = readonly [Vec3, Vec3];
const NEAR = 0.01;

const sides = (shape: readonly Vec2[]) =>
  shape.map((p, i) => [p, shape[(i + 1) % shape.length] as Vec2] as const);

/** Co z úsečky `a`–`b` zbyde bez částí, které leží na některé z `others`; podíly délky. */
function uncovered(a: Vec2, b: Vec2, others: readonly (readonly [Vec2, Vec2])[]): [number, number][] {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < NEAR) return [];
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const along = (p: Vec2) => (p.x - a.x) * u.x + (p.y - a.y) * u.y;
  const off = (p: Vec2) => Math.abs((p.x - a.x) * u.y - (p.y - a.y) * u.x);
  return others
    .filter(([p, q]) => off(p) < NEAR && off(q) < NEAR)
    .reduce<[number, number][]>(
      (left, [p, q]) => {
        const [t0, t1] = [Math.min(along(p), along(q)), Math.max(along(p), along(q))];
        return left
          .flatMap(([x, y]): [number, number][] => [
            [x, Math.min(y, t0)],
            [Math.max(x, t1), y],
          ])
          .filter(([x, y]) => y - x > NEAR);
      },
      [[0, l]],
    )
    .map(([x, y]) => [x / l, y / l]);
}

/** Díly vrstvy, které na konci `end` (0 začátek, 1 konec) na díl navazují. */
const nextTo = (bar: Bar, end: 0 | 1, layer: readonly Bar[]): Bar[] =>
  layer.filter((b) => b !== bar && Math.abs(end ? b.s0 - bar.s1 : b.s1 - bar.s0) < NEAR);

/** Povrch dílu `bar` jako trojúhelníky bez stěn, které zakryje navazující díl (všechny díly dohromady = uzavřené těleso). */
export function barSurface(f: BoxFrame, bar: Bar, layer: readonly Bar[]): Vec3[] {
  const ring = signedArea(bar.shape) < 0 ? [...bar.shape].reverse() : bar.shape;
  const at = (p: Vec2, s: number): Vec3 => ({ ...atBox(f, s, p.x), z: p.y });
  const long = sides(ring).flatMap(([p, q]) => {
    const [a, b, c, d] = [at(p, bar.s0), at(p, bar.s1), at(q, bar.s1), at(q, bar.s0)];
    return [a, b, c, a, c, d];
  });
  const caps = ([0, 1] as const).flatMap((end) => {
    const next = nextTo(bar, end, layer).map((b) => b.shape);
    const open = next.length ? difference(planePolygon(ring), next) : planePolygon(ring);
    return open
      .filter((g) => polygonsArea([g]) > 1)
      .flatMap((g) => {
        const pts = [g.outer, ...g.holes].flat();
        return triangulateShape(g.outer, g.holes).flatMap((t) => {
          const tri = t.map((i) => pts[i] as Vec2);
          const own = signedArea(tri) < 0 === !end ? tri.reverse() : tri;
          return own.map((p) => at(p, end ? bar.s1 : bar.s0));
        });
      });
  });
  return [...long, ...caps];
}

/** Hrany dílu `bar` bez švů s ostatními díly téže vrstvy. */
export function barEdges(f: BoxFrame, bar: Bar, mesh: TriMesh, layer: readonly Bar[]): Line[] {
  const long = mesh.edges
    .flatMap((l) => l.slice(1).map((k, i) => [mesh.points[l[i] as number], mesh.points[k]] as const))
    .filter((e): e is Line => !!e[0] && !!e[1] && Math.abs(toBox(f, e[0]).s - toBox(f, e[1]).s) > NEAR);
  const ends = ([bar.s0, bar.s1] as const).flatMap((s, end) => {
    const others = nextTo(bar, end ? 1 : 0, layer).flatMap((b) => sides(b.shape));
    return sides(bar.shape).flatMap(([a, b]) => {
      const at = (t: number): Vec3 => ({
        ...atBox(f, s, a.x + (b.x - a.x) * t),
        z: a.y + (b.y - a.y) * t,
      });
      return uncovered(a, b, others).map(([x, y]): Line => [at(x), at(y)]);
    });
  });
  return [...long, ...ends];
}
