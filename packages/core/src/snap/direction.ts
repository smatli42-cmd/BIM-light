// Přitažení směru (standard ručního kreslení 2.2) na jednom místě: půdorys, papír, řez i výkres obkladu. Směr drží
// krok do 4°; s dosahem `reach` (mm, body obrazovky / zvětšení) navíc jen když je kurzor blízko přitažené přímky –
// u dlouhé hrany jsou 4° stovky milimetrů a roh by nešel posunout o málo.
import { dist, type Vec2 } from '../geometry/index.ts';
import { ANGLE_SNAP_DEG } from './types.ts';

const NEAR = (ANGLE_SNAP_DEG * Math.PI) / 180;

/** Přitáhne se směr s odchylkou `diff` (rad) u čáry délky `length` (mm)? Bez `reach` rozhoduje jen úhel. */
export function inDirection(diff: number, length: number, reach = Infinity): boolean {
  return diff <= NEAR && length * Math.sin(diff) <= reach;
}

/** Dosah pomocné čáry od rohu `p`: 'x' = svislá čára (stejné x), 'y' = vodorovná. */
export type GuideTol = (axis: 'x' | 'y', p: Vec2) => number;

/**
 * Pomocná čára ve směru vlastní dlouhé hrany (od jejího konce `ends`) je totéž co přitažení směru, platí pro ni
 * tedy i jeho dosah – jinak by roh vrátila zpět ona. Krátké hrany a čáry od jiných prvků mají dosah `tol`.
 */
export function guideTolerance(
  raw: Vec2,
  tol: number,
  reach: number | undefined,
  ends: readonly Vec2[],
): GuideTol {
  if (reach === undefined) return () => tol;
  const long = ends.filter((e) => dist(e, raw) * Math.sin(NEAR) > reach);
  return (axis, p) => (long.some((e) => Math.abs(e[axis] - p[axis]) < 1) ? Math.min(tol, reach) : tol);
}
