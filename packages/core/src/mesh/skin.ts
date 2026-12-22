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
  /** Prstence v rovině prvního a posledního víka (body ve stejném pořadí jako prstenec); chybí = konec otevřený. */
  readonly start?: readonly Vec2[];
  readonly end?: readonly Vec2[];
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
    if (ends.start) cap(at(rings, 0), ends.start, false, out);
    if (ends.end) cap(at(rings, rings.length - 1), ends.end, true, out);
  }
  return out;
}

/**
 * Rovný okraj mezi vnějším a vnitřním prstencem (body v rovině, oba proti směru hodin). Obvykle stačí pás bod po
 * bodu; když by se pás překlopil (otvor hodně stranou), rozdělí se plocha s otvorem spojeným nejkratší spojnicí.
 */
export function rimBand(
  points: readonly Vec3[],
  outer: { readonly ring: RingIndex; readonly flat: readonly Vec2[] },
  inner: { readonly ring: RingIndex; readonly flat: readonly Vec2[] },
): number[] {
  const out: number[] = [];
  band(points, outer.ring, inner.ring, out);
  const where = new Map([
    ...outer.ring.map((v, i) => [v, at(outer.flat, i)] as const),
    ...inner.ring.map((v, i) => [v, at(inner.flat, i)] as const),
  ]);
  const flips = out.some((_, i) => {
    if (i % 3) return false;
    const tri = [0, 1, 2].map((k) => where.get(at(out, i + k)) as Vec2);
    return signedArea(tri) < -1e-6;
  });
  if (!flips) return out;
  const once = (s: { readonly ring: RingIndex; readonly flat: readonly Vec2[] }) =>
    s.ring.flatMap((v, i) => (v === at(s.ring, (i + 1) % s.ring.length) ? [] : [{ v, p: at(s.flat, i) }]));
  const [a, b] = [once(outer), once(inner)];
  let [best, i0, j0] = [Infinity, 0, 0];
  a.forEach((p, i) =>
    b.forEach((q, j) => {
      const d = Math.hypot(p.p.x - q.p.x, p.p.y - q.p.y);
      if (d < best) [best, i0, j0] = [d, i, j];
    }),
  );
  // Obvod: vnější prstenec dokola, spojnice, vnitřní pozpátku a zpět.
  const loop = [
    ...a.map((_, k) => at(a, (i0 + k) % a.length)),
    at(a, i0),
    ...b.map((_, k) => at(b, (j0 - k + b.length) % b.length)),
    at(b, j0),
  ];
  return triangulate(loop.map((q) => q.p)).flatMap(([x, y, z]) => [
    at(loop, x).v,
    at(loop, y).v,
    at(loop, z).v,
  ]);
}
