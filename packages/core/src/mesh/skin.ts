// Plášť mezi po sobě jdoucími prstenci bodů (navrh-3d-tvary 5.1): společný základ rotace, trubky a dalších
// tvarů (přechod a prohlubeň = delší řada prstenců se dvěma víky). Prstence jsou uzavřené smyčky indexů se
// stejným počtem bodů; bod společný více prstencům (pól na ose rotace) má jeden index a trojúhelník bez plochy
// se vynechá. Výsledek je uzavřený z konstrukce – víka, nebo `wrap` (poslední prstenec navazuje na první).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { signedArea } from '../slab/geometry.ts';
import { at } from './types.ts';

export type RingIndex = readonly number[];

const dist2 = (p: Vec3, q: Vec3) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;

function push(out: number[], a: number, b: number, c: number) {
  if (a !== b && b !== c && a !== c) out.push(a, b, c);
}

/** Pás mezi dvěma prstenci: čtyřúhelníky dělené kratší úhlopříčkou. */
function band(points: readonly Vec3[], r0: RingIndex, r1: RingIndex, out: number[]) {
  const n = r0.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b, c, d] = [at(r0, i), at(r0, j), at(r1, j), at(r1, i)];
    // O kousek delší úhlopříčka nerozhoduje – jinak by zaokrouhlení střídalo dělení rovných ploch.
    if (dist2(at(points, b), at(points, d)) < dist2(at(points, a), at(points, c)) * (1 - 1e-6)) {
      push(out, a, b, d);
      push(out, b, c, d);
    } else {
      push(out, a, b, c);
      push(out, a, c, d);
    }
  }
}

/** Víko prstence v jeho rovině (`flat` = body prstence v rovině); `forward` = ve směru prstence. Bod, který
 * prstenec opakuje (ostrý roh převzorkovaného obrysu), se bere jednou. */
function cap(all: RingIndex, points: readonly Vec2[], forward: boolean, out: number[]) {
  const own = all.flatMap((v, i) => (v === at(all, (i + 1) % all.length) ? [] : [i]));
  const [ring, flat] = [own.map((i) => at(all, i)), own.map((i) => at(points, i))];
  if (ring.length < 3) return;
  const along = signedArea(flat) > 0;
  for (const [i, j, k] of triangulate(flat)) {
    const [a, b, c] = [at(ring, i), at(ring, j), at(ring, k)];
    if (along === forward) push(out, a, b, c);
    else push(out, a, c, b);
  }
}

export interface SkinEnds {
  /** Prstence v rovině prvního a posledního víka (body ve stejném pořadí jako prstenec). */
  readonly start: readonly Vec2[];
  readonly end: readonly Vec2[];
}

/** Trojúhelníky pláště; `ends` = víka na koncích, `'wrap'` = kruh prstenců bez konců. */
export function skin(
  points: readonly Vec3[],
  rings: readonly RingIndex[],
  ends: SkinEnds | 'wrap',
): number[] {
  const out: number[] = [];
  for (let k = 0; k + 1 < rings.length; k++) band(points, at(rings, k), at(rings, k + 1), out);
  if (ends === 'wrap') band(points, at(rings, rings.length - 1), at(rings, 0), out);
  else {
    cap(at(rings, 0), ends.start, false, out);
    cap(at(rings, rings.length - 1), ends.end, true, out);
  }
  return out;
}
