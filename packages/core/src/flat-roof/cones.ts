// Stavební kameny tvaru spádové vrstvy (plocha-strecha P1, P3): každý zdroj spádu je „kužel“ = největší
// z několika rovin (jehlan k vpusti, úžlabí podél čáry); povrch je nejnižší z kuželů (voda teče k nejbližšímu
// odtoku). Hřbet je „stan“ = nejmenší z rovin, povrch zvedne (největší z povrchu a stanu). Všechny části
// jsou rovinné, takže plochy spádu zůstanou rovinné jako u klínů a výška je spojitá.
import type { Vec2 } from '../geometry/index.ts';
import { evalLin, subLin, type Lin } from './convex.ts';
import type { DrainageLine } from './types.ts';

/** Kužel: hodnota = největší z rovin; `splits` = přímky, kde se mění platná rovina; `drain` = kam teče. */
export interface Cone {
  readonly planes: readonly Lin[];
  readonly splits: readonly Lin[];
  /** Index vpusti, ke které kužel odvádí vodu (−1 = žádná, pultová rovina). */
  readonly drain: number;
  /** Značka roviny k (stejná značka = jedna rovina ve výkresu). */
  tag(k: number): string;
}

/** Stan (hřbet): hodnota = nejmenší z rovin. */
export interface Tent {
  readonly planes: readonly Lin[];
  readonly splits: readonly Lin[];
  tag(k: number): string;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Nejvyšší rovina v bodě (index a hodnota). */
export function topPlane(fs: readonly Lin[], p: Vec2): { k: number; v: number } {
  return fs.reduce((b, f, k) => (evalLin(f, p) > b.v + 1e-9 ? { k, v: evalLin(f, p) } : b), {
    k: 0,
    v: -Infinity,
  });
}

/** Nejnižší rovina v bodě (index a hodnota). */
export function lowPlane(fs: readonly Lin[], p: Vec2): { k: number; v: number } {
  return fs.reduce((b, f, k) => (evalLin(f, p) < b.v - 1e-9 ? { k, v: evalLin(f, p) } : b), {
    k: 0,
    v: Infinity,
  });
}

/** Platný kužel v bodě: nejnižší z kuželů, na něm nejvyšší rovina. */
export function activeCone(cones: readonly Cone[], p: Vec2): { i: number; k: number; v: number } {
  return cones.reduce(
    (b, c, i) => {
      const t = topPlane(c.planes, p);
      return t.v < b.v - 1e-9 ? { i, ...t } : b;
    },
    { i: 0, k: 0, v: Infinity },
  );
}

/** Přímky, na kterých se dvě roviny rovnají (rovnoběžné roviny přímku nemají). */
function pairSplits(planes: readonly Lin[]): Lin[] {
  const out: Lin[] = [];
  planes.forEach((f, i) =>
    planes.slice(i + 1).forEach((g) => {
      const d = subLin(f, g);
      if (Math.hypot(d.a, d.b) > 1e-12) out.push(d);
    }),
  );
  return out;
}

/** Jehlan kolem vpusti d (P1): s · (p − d)·směr pro směry +u, +v, −u, −v; dělí ho dvě úhlopříčky. */
export function pyramidCone(d: Vec2, s: number, angle: number, index: number): Cone {
  const [c, n] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const dirs = [
    { x: c, y: n },
    { x: -n, y: c },
    { x: -c, y: -n },
    { x: n, y: -c },
  ];
  const planes = dirs.map((u) => ({ a: s * u.x, b: s * u.y, c: -s * (u.x * d.x + u.y * d.y) }));
  const normals = [
    { x: c + n, y: n - c },
    { x: c - n, y: n + c },
  ];
  const splits = normals.map((m) => ({ a: m.x, b: m.y, c: -(m.x * d.x + m.y * d.y) }));
  return { planes, splits, drain: index, tag: (k) => `${index}:${k}` };
}

/** Pultová rovina jako kužel s jedinou rovinou. */
export const planeCone = (lin: Lin): Cone => ({ planes: [lin], splits: [], drain: -1, tag: () => 'plane' });

/** Souřadnice podél čáry (t od bodu o ve směru u) a napříč (n) jako lineární funkce. */
function frame(o: Vec2, u: Vec2) {
  const t: Lin = { a: u.x, b: u.y, c: -(u.x * o.x + u.y * o.y) };
  const n: Lin = { a: -u.y, b: u.x, c: u.y * o.x - u.x * o.y };
  return { t, n };
}

/** a·f + b·g + c (kombinace lineárních funkcí). */
const comb = (k: number, f: Lin, m: number, g: Lin, c: number): Lin => ({
  a: k * f.a + m * g.a,
  b: k * f.b + m * g.b,
  c: k * f.c + m * g.c + c,
});

/**
 * Úžlabí / kontraspád (P3): od nižšího konce (výška c0 = povrch bez čar) stoupá podél čáry spádem sv, boky
 * spádem s; za horním koncem plným spádem s, za nižším jako jehlan. Kužel = největší ze šesti rovin.
 */
export function valleyCone(
  line: DrainageLine,
  base: (p: Vec2) => { v: number; drain: number },
  s: number,
  index: number,
): Cone {
  const [ba, bb] = [base(line.a), base(line.b)];
  const [lo, hi, low] = ba.v <= bb.v ? [line.a, line.b, ba] : [line.b, line.a, bb];
  const len = Math.hypot(hi.x - lo.x, hi.y - lo.y);
  const u = { x: (hi.x - lo.x) / len, y: (hi.y - lo.y) / len };
  const sv = Math.min(s, Math.max(0, (line.slope ?? (s * 100) / Math.SQRT2) / 100));
  const { t, n } = frame(lo, u);
  const c0 = low.v;
  const planes = [
    comb(sv, t, s, n, c0),
    comb(sv, t, -s, n, c0),
    comb(s, t, 0, n, c0 + (sv - s) * len),
    comb(-s, t, 0, n, c0),
    // Za nižším koncem (t < 0) jehlan jako u vpusti – boky podél úžlabí jinak sníží povrch i tam.
    comb(0, t, s, n, c0),
    comb(0, t, -s, n, c0),
  ];
  return { planes, splits: pairSplits(planes), drain: low.drain, tag: (k) => `l${index}:${k}` };
}

/** Výchozí spád boků hřbetu (%): rozháněcí klín (Rozhodl Code P3-6). */
export const RIDGE_SIDE_SLOPE = 10;

/**
 * Hřbet (P3, rozháněcí klín): vodorovný ve výšce nejvyššího bodu povrchu pod ním, boky a čela klesají spádem sr. Stan =
 * nejmenší ze čtyř rovin; povrch je větší z povrchu a stanu, takže hřbet vodu rozdělí a výška je spojitá.
 * Boky nejsou mírnější než hlavní spád.
 */
export function ridgeTent(line: DrainageLine, base: (p: Vec2) => number, s: number, index: number): Tent {
  const { a, b } = line;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const sr = Math.max(s, (line.slope ?? RIDGE_SIDE_SLOPE) / 100);
  const steps = Math.max(8, Math.ceil(len / 100));
  const h = Math.max(
    ...Array.from({ length: steps + 1 }, (_, i) =>
      base({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }),
    ),
  );
  const { t, n } = frame(a, u);
  const planes = [
    comb(0, t, -sr, n, h),
    comb(0, t, sr, n, h),
    comb(-sr, t, 0, n, h + sr * len),
    comb(sr, t, 0, n, h),
  ];
  return { planes, splits: pairSplits(planes), tag: (k) => `r${index}:${k}` };
}
