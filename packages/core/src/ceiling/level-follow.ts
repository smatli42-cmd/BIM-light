// Úrovně podhledu jdou se stěnami (návrh podhledů, kap. 3, pravidlo 1; základ 25): když se místnost posune celá,
// jdou s ní všechny; když se pohne jedna stěna, jde s ní strana úrovně, která na jejím líci leží.
import type { PlanePolygon } from '../covering/polygon.ts';
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import { edgesOf, toSegment, type Segment } from './segments.ts';
import type { CeilingLevel } from './types.ts';

/** Bod úrovně blíž k líci leží na něm (mm). */
const ON_WALL = 1;
const STILL = 0.01;

/** Posun kolmo na hranu: `n · v = d`. */
interface Push {
  readonly edge: Segment;
  readonly n: Vec2;
  readonly d: number;
}

/** Úrovně s vlastním tvarem posunuté zobrazením bodů. */
export const mapLevels = (
  levels: readonly CeilingLevel[],
  map: (pts: readonly Vec2[]) => Vec2[],
): CeilingLevel[] =>
  levels.map((l) =>
    l.shape.kind === 'own' ? { ...l, shape: { ...l.shape, points: map(l.shape.points) } } : l,
  );

/** Společný posun celého obrysu, nebo null. */
function wholeShift(from: readonly Vec2[], to: readonly Vec2[]): Vec2 | null {
  const [p] = from;
  if (!p || from.length !== to.length) return null;
  const fits = (v: Vec2) =>
    from.every((a) => to.some((b) => dist({ x: a.x + v.x, y: a.y + v.y }, b) < STILL));
  return to.map((q) => sub(q, p)).find(fits) ?? null;
}

/** Posuny hran; pořadí vrcholů obou obrysů smí být pootočené. */
function pushes(from: readonly Vec2[], to: readonly Vec2[]): Push[] {
  const n = from.length;
  if (n !== to.length || !n) return [];
  const turned = (k: number) => from.map((_, i) => to[(i + k) % n] as Vec2);
  const cost = (r: readonly Vec2[]) => r.reduce((a, q, i) => a + dist(q, from[i] as Vec2), 0);
  const best = from.map((_, k) => turned(k)).sort((a, b) => cost(a) - cost(b))[0] as Vec2[];
  const after = edgesOf(best);
  return edgesOf(from).flatMap((edge, i): Push[] => {
    const next = after[i] as Segment;
    const [d0, d1] = [norm(sub(edge[1], edge[0])), norm(sub(next[1], next[0]))];
    if (Math.abs(cross(d0, d1)) > 1e-6) return [];
    const normal = { x: -d0.y, y: d0.x };
    return [{ edge, n: normal, d: dot(normal, sub(next[0], edge[0])) }];
  });
}

/** Bod na lících: jeden líc ho posune kolmo, dva (kout) do nového průsečíku. */
function pushed(p: Vec2, list: readonly Push[]): Vec2 {
  const [a, ...rest] = list.filter((x) => toSegment(p, x.edge) < ON_WALL);
  if (!a) return p;
  const b = rest.find((x) => Math.abs(cross(a.n, x.n)) > 1e-3);
  if (!b) return { x: p.x + a.n.x * a.d, y: p.y + a.n.y * a.d };
  const k = cross(a.n, b.n);
  return { x: p.x + (a.d * b.n.y - b.d * a.n.y) / k, y: p.y + (b.d * a.n.x - a.d * b.n.x) / k };
}

/** Úrovně po změně obrysu místnosti; stejné pole = nic se nepohnulo. */
export function levelsAfterWalls(
  levels: readonly CeilingLevel[],
  before: PlanePolygon,
  after: PlanePolygon,
): readonly CeilingLevel[] {
  const v = wholeShift(before.outer, after.outer);
  if (v)
    return Math.hypot(v.x, v.y) < STILL
      ? levels
      : mapLevels(levels, (pts) => pts.map((p) => ({ x: p.x + v.x, y: p.y + v.y })));
  const list = pushes(before.outer, after.outer).filter((x) => Math.abs(x.d) > STILL);
  return list.length ? mapLevels(levels, (pts) => pts.map((p) => pushed(p, list))) : levels;
}
