// Obrázky funkcí: šikmý pohled na volný kus nábytku (kvádr a čára v osách x po délce, y do hloubky, z nahoru).
import { L, pg, type P2 } from './base.ts';

export function oblique(ox: number, oy: number, k: number) {
  const p = (x: number, y: number, z: number): P2 => [ox + (x + y * 0.42) * k, oy - (z + y * 0.27) * k];
  const box = (x: number, y: number, z: number, dx: number, dy: number, dz: number, c = 'g') =>
    pg([p(x, y, z + dz), p(x + dx, y, z + dz), p(x + dx, y + dy, z + dz), p(x, y + dy, z + dz)], c + 't') +
    pg([p(x + dx, y, z), p(x + dx, y + dy, z), p(x + dx, y + dy, z + dz), p(x + dx, y, z + dz)], c + 's') +
    pg([p(x, y, z), p(x + dx, y, z), p(x + dx, y, z + dz), p(x, y, z + dz)], c + 'f');
  type P3 = readonly [number, number, number];
  const ln = (a: P3, b: P3, c: string) => L(...p(...a), ...p(...b), c);
  return { p, box, ln };
}
export type Oblique = ReturnType<typeof oblique>;
