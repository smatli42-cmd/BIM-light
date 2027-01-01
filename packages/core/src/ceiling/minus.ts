// Rozdíl ploch s dírami: podhled bez vyšší úrovně, úroveň bez kaslíku.
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { polygonPerimeter } from '../slab/geometry.ts';
import { turned, turnOf } from './turn.ts';

type Polys = readonly PlanePolygon[];

const mapped = (polys: Polys, f: (p: Vec2) => Vec2): PlanePolygon[] =>
  polys.map((p) => ({ outer: p.outer.map(f), holes: p.holes.map((h) => h.map(f)) }));

/** Souřadnice na desetitisícinu mm: hrany ve směru místnosti jsou pak přesně vodorovné a svislé. */
const fine = ({ x, y }: Vec2): Vec2 => ({ x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 });

function cut(a: Polys, b: Polys): PlanePolygon[] {
  const left = difference(
    a,
    b.map((p) => p.outer),
  );
  const holes = b.flatMap((p) => p.holes.map((h) => ({ outer: h, holes: [] })));
  return holes.length ? [...left, ...intersectPolys(a, holes)] : left;
}

/**
 * Rozdíl ploch, které smí mít díry. V natočené místnosti leží okraj úrovně nebo kaslíku o miliontiny mm vedle stěny a
 * rozdíl by nechal podél ní neviditelný proužek (napojení na stěny se pak počítalo dvakrát). Počítá se proto ve směru
 * místnosti, kde jsou hrany přesně v osách.
 */
export function minus(a: Polys, b: Polys): PlanePolygon[] {
  if (!a.length || !b.length) return [...a];
  const turn = turnOf(a);
  if (!turn) return cut(a, b);
  const local = turned(-turn);
  const flat = (x: Polys) => mapped(x, (p) => fine(local(p)));
  return mapped(cut(flat(a), flat(b)), turned(turn));
}

/** Užší pruh je mezera mezi deskou a stěnou (mm). */
const STRIP = 100;

export const thin = (p: PlanePolygon): boolean =>
  (2 * polygonsArea([p])) / [p.outer, ...p.holes].reduce((a, h) => a + polygonPerimeter(h), 0) < STRIP;
