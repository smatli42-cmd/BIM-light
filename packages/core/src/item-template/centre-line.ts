// Střednice dráhy (navrh-3d-tvary T2, STAV-tvary-3d P): místa, ve kterých leží průřez trubky nebo obrys přechodu.
// Lomená dráha má v lomu oblouk, nebo pokos; křivka prochází všemi body plynule (přirozený kubický spline).
import type { Vec3 } from '../covering/frame.ts';
import { CREASE_DEG } from '../mesh/index.ts';
import { add, cross, dot, len, sub, unit } from '../mesh/vec.ts';
import { arcSteps } from './arc-points.ts';
import type { ShapeCtx } from './shape-context.ts';

/** Největší lom dráhy (°) – víc = dráha se vrací. */
const MAX_TURN = 150;
const RAD = Math.PI / 180;
/** Natočení křivky mezi dvěma místy (rad) a jemné dělení úseku pro jeho měření. */
const CURVE_STEP = 6 * RAD;
const FINE = 48;

const nth = <T>(a: readonly T[], i: number) => a[i] as T;
const round = (x: number) => Math.round(x * 10) / 10;
export const angleOf = (a: Vec3, b: Vec3) => Math.atan2(len(cross(a, b)), dot(a, b));

/** Místo dráhy: bod osy, směr dráhy v něm a zda je to ostrý lom (vyznačená hrana). */
export interface Stop {
  readonly p: Vec3;
  readonly t: Vec3;
  readonly sharp: boolean;
  /** Směr do lomu na pokos a natažení průřezu v něm. */
  readonly mitre?: { readonly to: Vec3; readonly by: number };
  /** Pořadí bodu dráhy (v lomu s ohybem jeho střed). */
  readonly knot?: number;
}

/** Délka, kterou z úseků u lomu ubere ohyb (nebo pokos trubky o poloměru r). */
const setback = (turn: number, r: number) => r * Math.tan(turn / 2);

/** Lomy dráhy (rad) s kontrolou obratu a místa pro ohyby; null = chyba. */
export function turns(
  path: readonly { p: Vec3; i: number }[],
  bend: number,
  r: number,
  c: ShapeCtx,
): number[] | null {
  const at = `${c.path}.shape`;
  const dir = path.slice(1).map((q, k) => unit(sub(q.p, nth(path, k).p)));
  const out = path.map((_, k) => (k && k < dir.length ? angleOf(nth(dir, k - 1), nth(dir, k)) : 0));
  const back = out.findIndex((a) => a > MAX_TURN * RAD);
  if (back >= 0) {
    c.issues.push({
      path: `${at}.path[${nth(path, back).i}]`,
      message: `dráha se tu vrací (lom nad ${MAX_TURN}°)`,
    });
    return null;
  }
  for (let k = 0; k < dir.length; k++) {
    const room = len(sub(nth(path, k + 1).p, nth(path, k).p));
    const factor = Math.tan(nth(out, k) / 2) + Math.tan(nth(out, k + 1) / 2);
    if (factor * (bend || r) <= room + 1e-6) continue;
    const most = round(Math.floor((room / factor) * 10) / 10);
    // Ohyb menší než poloměr trubky nejde – pak pomůže jen delší úsek.
    c.issues.push(
      bend && most >= r
        ? {
            path: `${at}.bend`,
            message: `ohyb R ${round(bend)} se na úsek dlouhý ${round(room)} nevejde – nejvýš ${most}`,
          }
        : {
            path: `${at}.path[${nth(path, k + 1).i}]`,
            message: `úsek dlouhý ${round(room)} je na lom trubky krátký`,
          },
    );
    return null;
  }
  return out;
}

/** Osa lomené dráhy: ohyby jako body oblouku (začátek a konec oblouku leží na úsecích). */
export function centreLine(
  path: readonly { p: Vec3; i: number }[],
  turn: readonly number[],
  bend: number,
): Stop[] {
  return path.flatMap(({ p, i }, k): Stop[] => {
    const a = nth(turn, k);
    const d0 = k ? unit(sub(p, nth(path, k - 1).p)) : unit(sub(nth(path, 1).p, p));
    const d1 = k < path.length - 1 ? unit(sub(nth(path, k + 1).p, p)) : d0;
    if (a < 1e-4) return [{ p, t: d0, sharp: false, knot: i }];
    if (!bend) {
      const mitre = { to: unit(sub(d1, d0)), by: 1 / Math.cos(a / 2) };
      return [{ p, t: unit(add(d0, d1, 1)), sharp: a > CREASE_DEG * RAD, mitre, knot: i }];
    }
    const from = add(p, d0, -setback(a, bend));
    // Střed oblouku leží od začátku kolmo na příchozí směr, na straně odchozího.
    const side = unit(add(d1, d0, -dot(d1, d0)));
    const n = Math.max(2, arcSteps(bend, a));
    return Array.from({ length: n + 1 }, (_, j) => {
      const s = (a * j) / n;
      const q = add(add(from, d0, bend * Math.sin(s)), side, bend * (1 - Math.cos(s)));
      const t = add(add({ x: 0, y: 0, z: 0 }, d0, Math.cos(s)), side, Math.sin(s));
      return { p: q, t, sharp: false, ...(j === Math.round(n / 2) && { knot: i }) };
    });
  });
}

/** Druhé derivace přirozeného spline v uzlech t s hodnotami y (třídiagonální soustava). */
function bends(t: readonly number[], y: readonly number[]): number[] {
  const n = t.length;
  const h = (i: number) => nth(t, i + 1) - nth(t, i);
  const c = [0];
  const d = [0];
  for (let i = 1; i < n - 1; i++) {
    const rhs = 6 * ((nth(y, i + 1) - nth(y, i)) / h(i) - (nth(y, i) - nth(y, i - 1)) / h(i - 1));
    const w = 2 * (h(i - 1) + h(i)) - h(i - 1) * nth(c, i - 1);
    c.push(h(i) / w);
    d.push((rhs - h(i - 1) * nth(d, i - 1)) / w);
  }
  const m = new Array<number>(n).fill(0);
  for (let i = n - 2; i > 0; i--) m[i] = nth(d, i) - nth(c, i) * nth(m, i + 1);
  return m;
}

/** Bod a směr křivky v úseku k (0…1). */
function splineOf(pts: readonly Vec3[]) {
  const t = [0];
  for (let i = 1; i < pts.length; i++) t.push(nth(t, i - 1) + len(sub(nth(pts, i), nth(pts, i - 1))));
  const axes = (['x', 'y', 'z'] as const).map((a) => {
    const y = pts.map((p) => p[a]);
    return { y, m: bends(t, y) };
  });
  return (k: number, s: number) => {
    const h = nth(t, k + 1) - nth(t, k);
    const [p, d] = [0, 1].map((order) => {
      const [x, y, z] = axes.map(({ y, m }) => {
        const [y0, y1, m0, m1] = [nth(y, k), nth(y, k + 1), nth(m, k), nth(m, k + 1)];
        const [a, b] = [1 - s, s];
        return order
          ? (y1 - y0) / h + (h / 6) * ((1 - 3 * a * a) * m0 + (3 * b * b - 1) * m1)
          : a * y0 + b * y1 + ((h * h) / 6) * ((a * a * a - a) * m0 + (b * b * b - b) * m1);
      });
      return { x: x as number, y: y as number, z: z as number };
    });
    return { p: p as Vec3, t: unit(d as Vec3) };
  };
}

/** Osa plynulé křivky: místa hustěji tam, kde se křivka víc stáčí. */
export function curveLine(pts: readonly Vec3[]): Stop[] {
  const at = splineOf(pts);
  const out: Stop[] = [{ ...at(0, 0), sharp: false, knot: 0 }];
  for (let k = 0; k < pts.length - 1; k++) {
    const fine = Array.from({ length: FINE + 1 }, (_, j) => at(k, j / FINE).t);
    const sum = [0];
    for (let j = 1; j <= FINE; j++) sum.push(nth(sum, j - 1) + angleOf(nth(fine, j - 1), nth(fine, j)));
    const total = nth(sum, FINE);
    const n = Math.max(1, Math.ceil(total / CURVE_STEP));
    for (let j = 1, i = 0; j < n; j++) {
      const want = (total * j) / n;
      while (nth(sum, i + 1) < want) i++;
      const f = (want - nth(sum, i)) / (nth(sum, i + 1) - nth(sum, i));
      out.push({ ...at(k, (i + f) / FINE), sharp: false });
    }
    out.push({ ...at(k, 1), sharp: false, knot: k + 1 });
  }
  return out;
}
