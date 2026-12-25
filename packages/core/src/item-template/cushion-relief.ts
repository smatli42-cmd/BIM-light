// Reliéf prošití (STAV-calouneni 4): dělení líce na síť bodů, hloubka prošití v bodě, švy a místa knoflíků. Počet
// dílků vyjde z rozměru a rozteče, krajní dílek je vždy celý – proužek na kraji nevznikne.
import type { Vec2 } from '../geometry/index.ts';
import { cornerLines } from './cushion-corner.ts';
import type { CushionPattern } from './cushion-types.ts';

export interface ReliefSpec {
  readonly pattern: CushionPattern;
  /** Rozměr líce a zaoblení (síť bodů leží uvnitř zaoblení). */
  readonly w: number;
  readonly h: number;
  readonly radius: number;
  /** Zaoblení rohů líce (cushion-corner.ts). */
  readonly corner: number;
  readonly cells: readonly [number, number];
  readonly depth: number;
  readonly buttons: boolean;
}

export interface Relief {
  readonly us: readonly number[];
  readonly vs: readonly number[];
  readonly depth: (u: number, v: number) => number;
  /** Švy jako řady bodů sítě [i, j]. */
  readonly seams: readonly (readonly (readonly [number, number])[])[];
  readonly buttons: readonly Vec2[];
}

/** S knoflíky drží šev jen část hloubky, celou má až u knoflíku. */
const SEAM_WITH_BUTTONS = 0.6;
/** Dosah prohlubně knoflíku v polovinách rozteče. */
const BUTTON_REACH = 0.9;

/** Kolik dílků se vejde a jaká je pak skutečná rozteč. */
export const cellCount = (size: number, pitch: number): number => Math.max(1, Math.round(size / pitch));

/** Dělení jednoho směru: body sítě a pořadí bodu na každé půlce dílku (jen uvnitř líce). */
interface Lines {
  readonly at: readonly number[];
  /** Pořadí bodu na čáře půlek `i` = 1 … 2n − 1. */
  readonly half: (i: number) => number;
}

/** Směr bez švů: jen kraje a dělení zaoblených rohů. */
const plainLines = (size: number, r: number, corner: number): Lines => {
  const lead = cornerLines(r, corner);
  return { at: [...lead, ...lead.map((x) => size - x).reverse()], half: () => 0 };
};

/** `k` bodů na půlku dílku; `arch` = hustěji u švu (oblý kanál), jinak rovnoměrně. */
function cellLines(size: number, r: number, corner: number, n: number, k: number, arch: boolean): Lines {
  const hu = size / n / 2;
  const at: number[] = [];
  // Krajní půlka: u kanálů je rovná (stačí jeden úsek), u kosočtverců se v ní mění rozšíření švu.
  const parts = arch ? 1 : Math.max(1, Math.round((k * (hu - r)) / hu));
  const even = Array.from({ length: parts }, (_, s) => r + ((hu - r) * s) / parts);
  const extra = cornerLines(r, corner).filter((x) => x < hu - 1 && even.every((y) => Math.abs(x - y) > 1));
  const lead = [...even, ...extra].sort((a, b) => a - b);
  const edge = lead.length;
  at.push(...lead);
  for (let i = 1; i < 2 * n - 1; i++)
    for (let s = 0; s < k; s++) {
      const x = arch
        ? i % 2
          ? Math.sin((Math.PI * s) / k / 2)
          : 1 - Math.cos((Math.PI * s) / k / 2)
        : s / k;
      at.push(hu * (i + x));
    }
  at.push(size - hu, ...lead.map((x) => size - x).reverse());
  return { at, half: (i) => edge + (i - 1) * k };
}

/** Klenutí kanálu: 1 uprostřed, 0 ve švu; krajní půlka se k hraně nesnižuje. */
function arch(x: number, size: number, n: number): number {
  const p = size / n;
  const q = Math.min(size - p / 2, Math.max(p / 2, x));
  const s = (q % p) / (p / 2) - 1;
  return Math.sqrt(Math.max(0, 1 - s * s));
}

/** Klenutí kosočtverce; v krajním pásu jde šev od knoflíku kolmo k hraně, roh je plný. */
function diamond(u: number, v: number, s: ReliefSpec): number {
  const [hu, hv] = [s.w / s.cells[0] / 2, s.h / s.cells[1] / 2];
  const [iu, iv] = [Math.min(s.w - hu, Math.max(hu, u)), Math.min(s.h - hv, Math.max(hv, v))];
  const [ou, ov] = [Math.abs(iu - u) > 1e-9, Math.abs(iv - v) > 1e-9];
  if (ou && ov) {
    const cu = Math.sin((Math.PI * Math.abs(iu - u)) / hu / 2);
    const cv = Math.sin((Math.PI * Math.abs(iv - v)) / hv / 2);
    return Math.sqrt(cu * cv);
  }
  const [a, b] = [iu / hu / 2, iv / hv / 2];
  return Math.sqrt(Math.abs(Math.sin(Math.PI * (a + b)) * Math.sin(Math.PI * (a - b))));
}

/** Místa knoflíků: čtverce v křížení švů, kosočtverce střídavě po půlkách. */
function buttonsOf(s: ReliefSpec): Vec2[] {
  if (!s.buttons) return [];
  const [n, m] = s.cells;
  const step = s.pattern === 'squares' ? 2 : 1;
  const out: Vec2[] = [];
  for (let j = step; j < 2 * m; j += step)
    for (let i = step; i < 2 * n; i += step)
      if ((i + j) % 2 === 0) out.push({ x: (s.w * i) / n / 2, y: (s.h * j) / m / 2 });
  return out;
}

/** Šikmé švy kosočtverců po půlkách dílků a krátké švy od krajních knoflíků k hraně. */
function diamondSeams(s: ReliefSpec, u: Lines, v: Lines, k: number): [number, number][][] {
  const [iu, iv] = [2 * s.cells[0] - 1, 2 * s.cells[1] - 1];
  const out: [number, number][][] = [];
  const walk = (i0: number, j0: number, dj: 1 | -1) => {
    const steps = Math.min(iu - i0, dj > 0 ? iv - j0 : j0 - 1) * k;
    if (steps > 0)
      out.push(Array.from({ length: steps + 1 }, (_, q) => [u.half(i0) + q, v.half(j0) + dj * q]));
  };
  const even = (i: number, j: number) => (i + j) % 2 === 0;
  for (let j = 1; j <= iv; j++) for (const dj of [1, -1] as const) if (even(1, j)) walk(1, j, dj);
  for (let i = 2; i <= iu; i++) {
    if (even(i, 1)) walk(i, 1, 1);
    if (even(i, iv)) walk(i, iv, -1);
  }
  const [lastU, lastV] = [u.at.length - 1, v.at.length - 1];
  const run = (n: number, at: (q: number) => [number, number]) =>
    out.push(Array.from({ length: n + 1 }, (_, q) => at(q)));
  for (let i = 1; i <= iu; i++) {
    if (even(i, 1)) run(v.half(1), (q) => [u.half(i), v.half(1) - q]);
    if (even(i, iv)) run(lastV - v.half(iv), (q) => [u.half(i), v.half(iv) + q]);
  }
  for (let j = 1; j <= iv; j++) {
    if (even(1, j)) run(u.half(1), (q) => [u.half(1) - q, v.half(j)]);
    if (even(iu, j)) run(lastU - u.half(iu), (q) => [u.half(iu) + q, v.half(j)]);
  }
  return out;
}

/** Rovné švy kanálů a čtverců přes celý líc. */
function straightSeams(s: ReliefSpec, u: Lines, v: Lines): [number, number][][] {
  const out: [number, number][][] = [];
  if (s.pattern !== 'horizontal')
    for (let i = 1; i < s.cells[0]; i++) out.push(v.at.map((_, j) => [u.half(2 * i), j]));
  if (s.pattern !== 'vertical')
    for (let j = 1; j < s.cells[1]; j++) out.push(u.at.map((_, i) => [i, v.half(2 * j)]));
  return out;
}

/** Hloubka se bere jen v bodech sítě, a to opakovaně (pěna, potah, okraj) – spočítá se jednou. */
function remembered(fn: (x: number, y: number) => number) {
  const known = new Map<number, number>();
  return (x: number, y: number): number => {
    const key = Math.round(x * 1000) * 1e8 + Math.round(y * 1000);
    const old = known.get(key);
    if (old !== undefined) return old;
    const v = fn(x, y);
    known.set(key, v);
    return v;
  };
}

/** Reliéf vzoru; `k` = dělení půlky dílku (jemnost). */
export function reliefOf(s: ReliefSpec, k: number): Relief {
  const [n, m] = s.cells;
  const flat = s.pattern === 'plain';
  const curved = s.pattern !== 'diamonds';
  const u =
    flat || s.pattern === 'horizontal'
      ? plainLines(s.w, s.radius, s.corner)
      : cellLines(s.w, s.radius, s.corner, n, k, curved);
  const v =
    flat || s.pattern === 'vertical'
      ? plainLines(s.h, s.radius, s.corner)
      : cellLines(s.h, s.radius, s.corner, m, k, curved);
  const buttons = buttonsOf(s);
  const fill = (x: number, y: number) =>
    s.pattern === 'diamonds'
      ? diamond(x, y, s)
      : (s.pattern === 'horizontal' ? 1 : arch(x, s.w, n)) * (s.pattern === 'vertical' ? 1 : arch(y, s.h, m));
  const seam = buttons.length ? SEAM_WITH_BUTTONS : 1;
  const reach = (BUTTON_REACH * Math.min(s.w / n, s.h / m)) / 2;
  const dimple = (x: number, y: number) => {
    let r = reach;
    for (const b of buttons) r = Math.min(r, Math.hypot(b.x - x, b.y - y));
    return Math.cos((Math.PI * r) / reach / 2) ** 2;
  };
  const depth = remembered((x, y) =>
    flat ? 0 : s.depth * (seam * (1 - fill(x, y)) + (buttons.length ? (1 - seam) * dimple(x, y) : 0)),
  );
  const seams = flat ? [] : curved ? straightSeams(s, u, v) : diamondSeams(s, u, v, k);
  return { us: u.at, vs: v.at, depth, seams, buttons };
}
