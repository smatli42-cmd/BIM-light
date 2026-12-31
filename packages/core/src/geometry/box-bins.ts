// Obdélníky roztříděné do čtvercové sítě: kterých se týká daný bod (hloubka tělesa v bodě výkresu, section/body-depth.ts).
import type { Vec2 } from './vec.ts';

export interface Box2 {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Nejvíc polí sítě na jednu stranu. */
const MOST = 64;

/** Pro bod položky, jejichž obdélník ho může obsahovat (v pořadí seznamu); mimo všechny obdélníky prázdné. */
export function boxBins<T>(items: readonly T[], boxOf: (x: T) => Box2): (p: Vec2) => readonly T[] {
  const boxes = items.map(boxOf);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { min, max } of boxes) {
    [x0, y0] = [Math.min(x0, min.x), Math.min(y0, min.y)];
    [x1, y1] = [Math.max(x1, max.x), Math.max(y1, max.y)];
  }
  const n = Math.max(1, Math.min(MOST, Math.ceil(Math.sqrt(items.length))));
  const cellOf = (from: number, to: number) => {
    const k = n / (to - from || 1);
    return (v: number) => Math.max(0, Math.min(n - 1, Math.floor((v - from) * k)));
  };
  const [col, row] = [cellOf(x0, x1), cellOf(y0, y1)];
  const bins = Array.from({ length: n * n }, (): T[] => []);
  items.forEach((x, k) => {
    const { min, max } = boxes[k] as Box2;
    for (let j = row(min.y); j <= row(max.y); j++)
      for (let i = col(min.x); i <= col(max.x); i++) bins[j * n + i]?.push(x);
  });
  return (p) => (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1 ? [] : (bins[row(p.y) * n + col(p.x)] ?? []));
}
