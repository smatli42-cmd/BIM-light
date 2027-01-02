// Průnik a srovnání vodorovných a svislých obdélníků bez knihovny: výsledek má souřadnice přímo ze vstupu, takže je
// na bit stejný jako z knihovny (rect-clip.test.ts). Kde by se výsledek lišit mohl (strany skoro na sobě, tenký
// obdélník), vrací null a počítá knihovna.
import type { Vec2 } from '../geometry/index.ts';
import type { PlanePolygon } from './polygon.ts';

interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Bližší strany (mm) se neberou za různé. */
const CLEAR = 1e-3;

/** Meze obdélníku se stranami podle os; cokoli jiného null. */
function boxOf(r: readonly Vec2[]): Box | null {
  if (r.length !== 4) return null;
  const [a, b, c, d] = r as readonly [Vec2, Vec2, Vec2, Vec2];
  const flat = a.y === b.y && b.x === c.x && c.y === d.y && d.x === a.x;
  const tall = a.x === b.x && b.y === c.y && c.x === d.x && d.y === a.y;
  if (!flat && !tall) return null;
  // Přičtená nula: knihovna zápornou nulu nevrací.
  const box = {
    x0: Math.min(a.x, c.x) + 0,
    y0: Math.min(a.y, c.y) + 0,
    x1: Math.max(a.x, c.x) + 0,
    y1: Math.max(a.y, c.y) + 0,
  };
  return box.x1 - box.x0 > CLEAR && box.y1 - box.y0 > CLEAR ? box : null;
}

/** Obdélník tak, jak ho vrací knihovna: od levého dolního rohu proti směru hodin; do 1 mm² se zahazuje (polygon.ts). */
const shapeOf = ({ x0, y0, x1, y1 }: Box): PlanePolygon[] =>
  (x1 - x0) * (y1 - y0) > 1.001
    ? [
        {
          outer: [
            { x: x0, y: y0 },
            { x: x1, y: y0 },
            { x: x1, y: y1 },
            { x: x0, y: y1 },
          ],
          holes: [],
        },
      ]
    : [];

const unsure = (b: Box) => Math.abs((b.x1 - b.x0) * (b.y1 - b.y0) - 1) <= 0.001;

/** Obdélník srovnaný jako z knihovny; null = spočítá ho knihovna. */
export function plainRect(r: readonly Vec2[]): PlanePolygon[] | null {
  const box = boxOf(r);
  return box && !unsure(box) ? shapeOf(box) : null;
}

const clear = (a: number, b: number) => a === b || Math.abs(a - b) > CLEAR;

/** Průnik dvou obdélníků; null = spočítá ho knihovna. */
export function rectClip(a: readonly PlanePolygon[], r: readonly Vec2[]): PlanePolygon[] | null {
  const [only] = a;
  if (a.length !== 1 || !only || only.holes.length) return null;
  const [p, q] = [boxOf(only.outer), boxOf(r)];
  if (!p || !q) return null;
  for (const x of [p.x0, p.x1]) if (!clear(x, q.x0) || !clear(x, q.x1)) return null;
  for (const y of [p.y0, p.y1]) if (!clear(y, q.y0) || !clear(y, q.y1)) return null;
  const box = {
    x0: Math.max(p.x0, q.x0),
    y0: Math.max(p.y0, q.y0),
    x1: Math.min(p.x1, q.x1),
    y1: Math.min(p.y1, q.y1),
  };
  if (box.x1 <= box.x0 || box.y1 <= box.y0) return [];
  return unsure(box) ? null : shapeOf(box);
}
