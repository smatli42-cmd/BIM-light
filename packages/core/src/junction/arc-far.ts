// Dosah řezu na obloukové stěně (fronta DS2-3): přímka řezu (pokos, líc souseda) protne kružnici dvakrát, ale
// napojení patří jen k průsečíku u konce stěny. Za patou kolmice ze středu na přímku se řez už neuplatní –
// jinak by třeba pokos půlkruhu s rovnou stěnou vykousl zub ve vrcholu oblouku.
import { arcData, cross, dot, mul, sub, type Path, type PathEnd } from '../geometry/index.ts';
import { clipAll, flip, isCircle, type Cut, type HalfPlane } from './half-plane.ts';
import type { Vec2 } from '../geometry/index.ts';

type Arc = Extract<Path, { kind: 'arc' }>;

/**
 * Polorovina, ve které řez `h` konce `end` neplatí; null = platí v celé polovině oblouku. `rMin` = nejmenší
 * poloměr řezaného pásu: přímka, která ho celý nepřetne, odřízne jen jeden souvislý kus.
 */
export function beyondCut(path: Arc, end: PathEnd, h: Cut, rMin: number): HalfPlane | null {
  if (isCircle(h)) return null;
  const { center, sweep } = arcData(path);
  // Střed na odříznuté straně: mezi průsečíky stěna zůstává, za druhým by zmizela.
  const depth = dot(sub(h.p, center), h.n);
  if (depth <= 1e-6 || depth >= rMin) return null;
  const dir = Math.sign(sweep) * (end === 'start' ? 1 : -1);
  const from = sub(path[end], center);
  const foot = Math.atan2(cross(from, h.n), dot(from, h.n)) * dir;
  if (foot <= 0 || foot >= Math.abs(sweep) / 2) return null;
  return { p: center, n: mul({ x: -h.n.y, y: h.n.x }, dir) };
}

/** Ořízne kousky pásu řezy konce `end`; každý řez jen v jeho dosahu. */
export function clipReach(
  polys: Vec2[][],
  cuts: readonly Cut[],
  arc: { path: Arc; end: PathEnd; rMin: number },
): Vec2[][] {
  return cuts.reduce((ps, h) => {
    const far = beyondCut(arc.path, arc.end, h, arc.rMin);
    return ps.flatMap((p) => (far ? [...clipAll(p, [flip(far), h]), ...clipAll(p, [far])] : clipAll(p, [h])));
  }, polys);
}
