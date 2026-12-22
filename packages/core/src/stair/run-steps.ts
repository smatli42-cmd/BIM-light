// Stupně ramene z kostry pro díly (nález K1a-2; navrh-schodiste-2 část 2.2, 5.2): skládané konstrukce, sloupky
// zábradlí a čáry schodnic berou výšku a polohu každého stupně z kostry (výjimky stair.setStep – vlastní výška,
// připíchnutá hrana), ne z průměru ramene `zStart + k · h` a `(k − 1) · b`.
import { add, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';

/** Horní líc nášlapu stupně k ramene (1…treads) – vlastní výška stupně z kostry. */
export function treadTop(g: StairGeometry, run: StairRun, k: number): number {
  if (k <= 0) return run.zStart;
  let i = 0;
  for (const t of g.layout.treads) if (t.run === run.index && ++i === k) return t.z;
  return run.zStart + k * run.rise;
}

/** Poloha hrany j ramene (0…treads) po ose ramene: mm od nástupu ve směru výstupu (z hran kostry). */
export function edgeStation(run: StairRun, j: number): number {
  const e = run.edges[j];
  return e ? dot(sub(mul(add(e[0], e[1]), 0.5), run.start), run.dir) : j * run.going;
}

/** Přední a zadní hrana stupně k (1…treads) po ose ramene. */
export const treadSpan = (run: StairRun, k: number): [number, number] => [
  edgeStation(run, k - 1),
  edgeStation(run, k),
];

/**
 * Výška čáry předních hran stupňů v místě u po ose ramene (boční schodnice, kotvení zábradlí): lomená čára přes
 * hrany z kostry – stupně s vlastní výškou nebo připíchnutou hranou mají jiný sklon než průměr ramene (K1a-2).
 */
export function nosingAt(g: StairGeometry, run: StairRun, u: number): number {
  let j = 0;
  while (j < run.treads - 1 && edgeStation(run, j + 1) <= u) j++;
  const [u0, u1] = [edgeStation(run, j), edgeStation(run, j + 1)];
  const [z0, z1] = [treadTop(g, run, j + 1), treadTop(g, run, j + 2)];
  return z0 + ((u - u0) / Math.max(1, u1 - u0)) * (z1 - z0);
}

/** Bod ramene: u po ose od nástupu, lat bočně (kladně vlevo). */
export const runPoint = (run: StairRun, u: number, lat: number): Vec2 =>
  add(add(run.start, mul(run.dir, u)), mul({ x: -run.dir.y, y: run.dir.x }, lat));
