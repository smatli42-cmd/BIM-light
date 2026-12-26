// Tělesa pro obrázky v panelech vlastností (maketa panelu trámů, část 3): hranol = profil v rovině (i se
// zářezy) vytažený kolmo na ni. Obecný díl bez závislosti na druhu prvku – použije ho panel trámů i editor
// typů oken a dveří. Vykreslení do SVG je v render-solids.ts. Rozměry v mm, z nahoru.
export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

/** Rozměr SVG v rem: px při velikosti rozhraní Střední (1 rem = 12 px), obrázek tak roste s volbou „Aa“. */
export const rem = (px: number): string => `${Math.round((px / 12) * 1000) / 1000}rem`;

export const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: P3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: P3): P3 => mul(a, 1 / (len(a) || 1));

const X: P3 = [1, 0, 0];
const Y: P3 = [0, 1, 0];
const Z: P3 = [0, 0, 1];

/** Skupina tónů: okolí, prvek (zvýrazněný), jeho lehčí díl, zdivo, průsvitná rovina, sklo, kování. */
export type Tone = 'c' | 'a' | 'b' | 'w' | 'r' | 'g' | 'k';

export interface Face {
  readonly pts: readonly P3[];
  /** Normála ven z tělesa. */
  readonly n: P3;
  /** Čelo vytažení (řez) – na něm se kreslí šrafa. */
  readonly cap?: boolean;
  /** Hrany, které se kreslí; chybí = celý obrys (prstenec má v obrysu i pomocný řez). */
  readonly lines?: readonly (readonly [P3, P3])[];
}

export interface SolidOptions {
  /** Šrafa na čelech (zdivo v řezu). */
  readonly hatch?: boolean;
  /** Posun hloubky při řazení (mm; záporný = dál od pozorovatele). */
  readonly bias?: number;
  /** Klíč pole, kterému těleso patří (data-d). */
  readonly k?: string;
}

export interface Solid extends SolidOptions {
  readonly faces: readonly Face[];
  readonly g: Tone;
}

/** Dvojice sousedních bodů uzavřeného mnohoúhelníku. */
export function edgesOf<T>(pts: readonly T[]): [T, T][] {
  return pts.map((p, i) => [p, pts[(i + 1) % pts.length] as T]);
}

/** Rovina profilu: počátek a dva kolmé jednotkové směry. */
export interface Plane3 {
  readonly o: P3;
  readonly u: P3;
  readonly v: P3;
}

/** Hranol: profil v rovině vytažený po normále u × v od `a` do `b`. */
export function extrude(
  pl: Plane3,
  profile: readonly P2[],
  range: readonly [number, number],
  g: Tone = 'c',
  opt: SolidOptions = {},
): Solid {
  const area = edgesOf(profile).reduce((s, [p, q]) => s + p[0] * q[1] - q[0] * p[1], 0);
  const pts = area < 0 ? [...profile].reverse() : profile;
  const n = cross(pl.u, pl.v);
  const [a, b] = range;
  const at = (p: P2, c: number): P3 => add(add(add(pl.o, mul(pl.u, p[0])), mul(pl.v, p[1])), mul(n, c));
  const sides = edgesOf(pts).flatMap(([p, q]): Face[] => {
    const d: P2 = [q[0] - p[0], q[1] - p[1]];
    if (Math.hypot(d[0], d[1]) < 1e-6) return [];
    return [
      { pts: [at(p, a), at(q, a), at(q, b), at(p, b)], n: norm(add(mul(pl.u, d[1]), mul(pl.v, -d[0]))) },
    ];
  });
  const caps: Face[] = [
    { pts: pts.map((p) => at(p, b)), n, cap: true },
    { pts: [...pts].reverse().map((p) => at(p, a)), n: mul(n, -1), cap: true },
  ];
  return { faces: [...caps, ...sides], g, ...opt };
}

/** Těleso mezi dolním a horním vodorovným obrysem se stejným počtem vrcholů proti směru hodin (zkosený základ). */
export function tapered(
  low: readonly P2[],
  top: readonly P2[],
  [a, b]: P2,
  g: Tone,
  opt: SolidOptions = {},
): Solid {
  const at = (p: P2, z: number): P3 => [p[0], p[1], z];
  const sides = edgesOf(low).flatMap(([p, q], i): Face[] => {
    const [r, s] = [top[(i + 1) % top.length] as P2, top[i] as P2];
    const pts = [at(p, a), at(q, a), at(r, b), at(s, b)];
    const n = cross(sub(pts[2] as P3, pts[0] as P3), sub(pts[3] as P3, pts[1] as P3));
    return len(n) < 1e-6 ? [] : [{ pts, n: norm(n) }];
  });
  const caps: Face[] = [
    { pts: top.map((p) => at(p, b)), n: Z, cap: true },
    { pts: [...low].reverse().map((p) => at(p, a)), n: mul(Z, -1), cap: true },
  ];
  return { faces: [...caps, ...sides], g, ...opt };
}

const O: P3 = [0, 0, 0];
/** Profil v rovině yz vytažený po x. */
export const alongX = (pts: readonly P2[], x0: number, x1: number, g?: Tone, o?: SolidOptions): Solid =>
  extrude({ o: O, u: Y, v: Z }, pts, [x0, x1], g, o);
/** Profil v rovině xz vytažený po y (normála je −y, proto obrácené meze). */
export const alongY = (pts: readonly P2[], y0: number, y1: number, g?: Tone, o?: SolidOptions): Solid =>
  extrude({ o: O, u: X, v: Z }, pts, [-y1, -y0], g, o);

/** Kvádr rovnoběžný s osami: rozsahy x, y, z. */
export function box(x: P2, y: P2, z: P2, g?: Tone, o?: SolidOptions): Solid {
  const profile: P2[] = [
    [y[0], z[0]],
    [y[1], z[0]],
    [y[1], z[1]],
    [y[0], z[1]],
  ];
  return alongX(profile, x[0], x[1], g, o);
}

type Edge3 = readonly [P3, P3];

/** Části hrany mimo úsečky `cover` na téže přímce. */
function uncovered([a, b]: Edge3, cover: readonly Edge3[]): Edge3[] {
  const ab = sub(b, a);
  const size = len(ab);
  if (size < 0.5) return [];
  const d = mul(ab, 1 / size);
  const t = (p: P3) => dot(sub(p, a), d);
  const off = (p: P3) => len(sub(p, add(a, mul(d, t(p)))));
  let rest: P2[] = [[0, size]];
  for (const [p, q] of cover) {
    if (off(p) > 0.5 || off(q) > 0.5) continue;
    const [lo, hi] = [Math.min(t(p), t(q)), Math.max(t(p), t(q))];
    rest = rest.flatMap(([x, y]): P2[] =>
      hi <= x || lo >= y
        ? [[x, y]]
        : [
            [x, Math.min(lo, y)],
            [Math.max(hi, x), y],
          ],
    );
  }
  return rest.filter(([x, y]) => y - x > 1).map(([x, y]) => [add(a, mul(d, x)), add(a, mul(d, y))] as const);
}

/**
 * Tělesa jednoho dílu dělená po stupních: společné hrany stěn v jedné rovině se nekreslí. Volá se se všemi
 * tělesy dílu najednou.
 */
export function withoutSeams(list: readonly Solid[]): Solid[] {
  const all = list.flatMap((s) => s.faces);
  const plane = (f: Face) => dot(f.n, f.pts[0] as P3);
  const lines = (f: Face) => {
    const near = all.filter((g) => g !== f && dot(g.n, f.n) > 0.9999 && Math.abs(plane(g) - plane(f)) < 0.5);
    const cover = near.flatMap((g) => edgesOf(g.pts));
    return edgesOf(f.pts).flatMap((e) => uncovered(e, cover));
  };
  return list.map((s) => ({ ...s, faces: s.faces.map((f) => ({ ...f, lines: lines(f) })) }));
}

/** Těleso z jádra (stěny s vrcholy x, y, z a normálou ven). */
export function solidOf(
  faces: readonly (readonly { readonly x: number; readonly y: number; readonly z: number }[])[],
  g: Tone,
  o: SolidOptions = {},
): Solid {
  return {
    ...{ g, ...o },
    faces: faces.map((f) => {
      const pts = f.map((p): P3 => [p.x, p.y, p.z]);
      const [a, b, c] = pts as [P3, P3, P3];
      return { pts, n: norm(cross(sub(b, a), sub(c, a))) };
    }),
  };
}
