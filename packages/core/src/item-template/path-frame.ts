// Soustava průřezu podél dráhy (STAV-tvary-3d P): u doprava a v nahoru při pohledu po směru dráhy. Bez zadaného směru
// se soustava jen naklání s dráhou (Freeform v Rhinu, nejmenší natočení), se směrem drží svislici (Roadlike).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { add, cross, dist, dot, len, mix, sub, unit } from '../mesh/vec.ts';
import { angleOf, type Stop } from './centre-line.ts';
import type { UpDirection } from './sweep-types.ts';

export interface Station extends Stop {
  readonly u: Vec3;
  readonly v: Vec3;
  /** Délka dráhy od začátku. */
  readonly s: number;
}

const nth = <T>(a: readonly T[], i: number) => a[i] as T;
/** Nejmenší sinus úhlu mezi dráhou a směrem nahoru (5°). */
const PARALLEL = Math.sin((5 * Math.PI) / 180);

const directionOf = (up: UpDirection): Vec3 => {
  const k = up.startsWith('-') ? -1 : 1;
  const a = up.slice(-1);
  return { x: a === 'x' ? k : 0, y: a === 'y' ? k : 0, z: a === 'z' ? k : 0 };
};

/** Směr nahoru kolmo na dráhu; null = je s ní rovnoběžný. */
function upright(t: Vec3, up: Vec3): Vec3 | null {
  const v = add(up, t, -dot(up, t));
  return len(v) < PARALLEL ? null : unit(v);
}

/** Soustava přenesená do dalšího místa bez kroucení (dvojí zrcadlení). */
function carried(v: Vec3, a: Stop, b: Stop): Vec3 {
  const flip = (x: Vec3, n: Vec3) => add(x, n, (-2 * dot(x, n)) / (dot(n, n) || 1));
  const c = sub(b.p, a.p);
  const n = sub(b.t, flip(a.t, c));
  const w = flip(flip(v, c), n);
  return unit(add(w, b.t, -dot(w, b.t)));
}

/** Místa dráhy se soustavou; číslo = pořadí místa, kde dráha běží rovnoběžně se směrem nahoru. */
export function stationsOf(stops: readonly Stop[], up?: UpDirection): Station[] | number {
  const out: Station[] = [];
  const first = nth(stops, 0).t;
  for (const [k, q] of stops.entries()) {
    const before = out.at(-1);
    const v = up
      ? upright(q.t, directionOf(up))
      : before
        ? carried(before.v, before, q)
        : (upright(first, directionOf('z')) ?? upright(first, directionOf('-y')));
    if (!v) return k;
    out.push({ ...q, v, u: cross(q.t, v), s: before ? before.s + dist(before.p, q.p) : 0 });
  }
  return out;
}

/** Posun bodu průřezu od dráhy (v lomu na pokos natažený do roviny pokosu). */
export function sectionOffset(q: Station, p: Vec2): Vec3 {
  const o = add(add({ x: 0, y: 0, z: 0 }, q.u, p.x), q.v, p.y);
  return q.mitre ? add(o, q.mitre.to, dot(o, q.mitre.to) * (q.mitre.by - 1)) : o;
}

/** Úsek dráhy, ve kterém leží délka s. */
function spanAt(all: readonly Station[], s: number): number {
  let [lo, hi] = [0, all.length - 1];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (nth(all, mid).s <= s) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Bod průřezu (u, v) v délce s na bod v prostoru. */
export function placeAlong(all: readonly Station[], p: Vec2, s: number): Vec3 {
  const k = spanAt(all, s);
  const [a, b] = [nth(all, k), nth(all, k + 1)];
  const t = (s - a.s) / (b.s - a.s);
  return mix(add(a.p, sectionOffset(a, p), 1), add(b.p, sectionOffset(b, p), 1), t);
}

/** Místo, kde obrys sahá dovnitř ohybu dál, než ohyb dovolí. */
export interface TightBend {
  readonly station: number;
  readonly reach: number;
  readonly most: number;
}

/** Nejhorší překryv průřezů v ohybu; `ring(k)` = body průřezu v místě k. */
export function tightBend(all: readonly Station[], ring: (k: number) => readonly Vec2[]): TightBend | null {
  let worst: TightBend | null = null;
  for (let k = 0; k < all.length - 1; k++) {
    const [a, b] = [nth(all, k), nth(all, k + 1)];
    const chord = sub(b.p, a.p);
    const lean = Math.tan(angleOf(a.t, chord)) + Math.tan(angleOf(chord, b.t));
    if (lean < 1e-6) continue;
    const most = len(chord) / lean;
    for (const [i, q] of [
      [k, a],
      [k + 1, b],
    ] as const) {
      const inward = q.mitre?.to ?? unit(add(sub(b.t, a.t), q.t, -dot(sub(b.t, a.t), q.t)));
      const reach = Math.max(...ring(i).map((p) => p.x * dot(q.u, inward) + p.y * dot(q.v, inward)));
      if (reach > most - 0.1 && (!worst || reach / most > worst.reach / worst.most))
        worst = { station: i, reach, most };
    }
  }
  return worst;
}
