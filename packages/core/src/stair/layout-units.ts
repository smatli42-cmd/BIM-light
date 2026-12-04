// Úseky osy schodiště sdružené do ramen (S4a): úseky spojené zabíhavými lomy jsou jedno rameno (délka =
// výstupní čára přes oblouky lomů), v lomu s podestou se osa zkrátí o polovinu podesty (pravoúhlý lom =
// polovina šířky ramene, rovný = polovina hloubky mezipodesty). Rovné rameno má hrany a okraje přímo z osy.
import { add, dist, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import { isSquareTurn, segmentDirs } from './path.ts';
import type { StairCorner } from './types.ts';
import { buildWalk } from './walk.ts';

export interface Unit {
  /** První úsek osy ramene. */
  readonly segment: number;
  readonly start: Vec2;
  readonly dir: Vec2;
  readonly lastDir: Vec2;
  /** Osa ramene od první do poslední podstupnice (bez podest). */
  readonly center: readonly Vec2[];
  readonly avail: number;
  readonly run: boolean;
  readonly winders: boolean;
  /** Podesty v lomu před ramenem. */
  readonly landingsBefore: readonly Vec2[][];
  treads: number;
}

/** Obdélník osy od bodu a podél směru d (délka) × šířka w. */
export function stairBand(a: Vec2, d: Vec2, length: number, w: number): Vec2[] {
  const n = mul(leftNormal(d), w / 2);
  const b = add(a, mul(d, length));
  return [add(a, mul(n, -1)), add(b, mul(n, -1)), add(b, n), add(a, n)];
}

/** Ramena a podesty z osy; text = zabíhavé stupně se do úseku nevejdou. */
export function flightUnits(
  center: readonly Vec2[],
  corners: readonly StairCorner[],
  width: number,
  depth: number,
  tread: number,
): Unit[] | string {
  const dirs = segmentDirs(center);
  const last = dirs.length - 1;
  const winder = (v: number) => corners[v - 1] === 'winders';
  const half = (v: number) => {
    if (v <= 0 || v > last || winder(v)) return 0;
    return isSquareTurn(dirs[v - 1] as Vec2, dirs[v] as Vec2) ? width / 2 : depth / 2;
  };
  const out: Unit[] = [];
  for (let i = 0; i <= last;) {
    let j = i;
    while (j < last && winder(j + 1)) j++;
    const [di, dj] = [dirs[i] as Vec2, dirs[j] as Vec2];
    const from = half(i);
    const start = add(center[i] as Vec2, mul(di, from));
    const end = add(center[j + 1] as Vec2, mul(dj, -half(j + 1)));
    const sub0 = [start, ...center.slice(i + 1, j + 1), end];
    const landingsBefore: Vec2[][] = [];
    if (i > 0) {
      const pd = dirs[i - 1] as Vec2;
      landingsBefore.push(stairBand(add(center[i] as Vec2, mul(pd, -from)), pd, 2 * from, width));
    }
    const w = j > i ? buildWalk(sub0, width) : null;
    if (typeof w === 'string') return w;
    const avail = w ? w.length : dist(start, end);
    const run = j > i || i === 0 || j === last || avail >= tread * 0.99;
    out.push({
      segment: i,
      start,
      dir: di,
      lastDir: dj,
      center: sub0,
      avail,
      run,
      winders: j > i,
      landingsBefore,
      treads: 0,
    });
    i = j + 1;
  }
  return out;
}

/** Hrany, okraje a stupně rovného ramene (obdélníky po b). */
export function straightEdges(u: Unit, b: number, width: number) {
  const n = mul(leftNormal(u.dir), width / 2);
  const at = (k: number) => add(u.start, mul(u.dir, k * b));
  const end = at(u.treads);
  return {
    edges: Array.from({ length: u.treads + 1 }, (_, k) => [add(at(k), n), sub(at(k), n)] as const),
    left: [add(u.start, n), add(end, n)],
    right: [sub(u.start, n), sub(end, n)],
    walk: [u.start, end],
    narrowest: null,
    outlines: Array.from({ length: u.treads }, (_, k) => stairBand(at(k), u.dir, b, width)),
  };
}
