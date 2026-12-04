// Technická izometrie hranolů pro obrázky krovu (K3 bod 5, pokyn uživatele 2026-11-29: „hezky“ jako průvodce
// střech – tenké čáry, bez stínování, trámy jako hranoly, čela šrafovaná). Vlastní malá projekce: hranol =
// osa ze dvou 3D bodů + šířka × výška; viditelné stěny podle normály, zakrývání malířovým algoritmem (vzdálené
// první, stěny vyplněné barvou papíru). Jen výpočet – kreslí BeamPicture.tsx, barvy dávají tokeny motivu.
export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

export interface Prism {
  readonly a: P3;
  readonly b: P3;
  /** Šířka (vodorovně napříč osou) a výška průřezu. */
  readonly w: number;
  readonly h: number;
  /** Kde leží osa v průřezu: střed (výchozí) nebo spodní líc (krokve na vaznicích). */
  readonly base?: 'center' | 'bottom';
  /** Co hranol je (role trámu, „wall“ = zdivo) – klik a zvýraznění. */
  readonly kind: string;
}

export interface Face {
  readonly pts: readonly P2[];
  /** Čelo hranolu (řez) – šrafuje se. */
  readonly cap: boolean;
  readonly kind: string;
  readonly index: number;
}

/** Pohled: azimut (° od +x proti směru hodin) a výška pozorovatele nad vodorovnou (°); 45 / 35,26 = izometrie. */
export interface View {
  readonly az: number;
  readonly el: number;
}
export const ISO: View = { az: 45, el: 35.26 };

/** Rovnoběžné promítání: směr k pozorovateli, osa vpravo a vzhůru na výkrese. */
function axes(v: View) {
  const [a, e] = [(v.az * Math.PI) / 180, (v.el * Math.PI) / 180];
  const view: P3 = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
  const right: P3 = [-Math.sin(a), Math.cos(a), 0];
  const up: P3 = [-Math.cos(a) * Math.sin(e), -Math.sin(a) * Math.sin(e), Math.cos(e)];
  return { view, right, up };
}

/** Bod na výkres (SVG y dolů). */
export function project(p: P3, v: View = ISO): P2 {
  const { right, up } = axes(v);
  return [dot(p, right), -dot(p, up)];
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: P3): P3 => mul(a, 1 / (Math.hypot(...a) || 1));

/** Rohy hranolu: 4 na začátku, 4 na konci (v pořadí kolem průřezu). */
export function corners(p: Prism): { s: P3[]; e: P3[] } {
  const ax = norm(sub(p.b, p.a));
  const world: P3 = Math.abs(ax[2]) > 0.999 ? [0, 1, 0] : [0, 0, 1];
  const up = norm(sub(world, mul(ax, dot(world, ax))));
  const left = cross(up, ax);
  const [h0, h1] = p.base === 'bottom' ? [0, p.h] : [-p.h / 2, p.h / 2];
  const ring = (o: P3) =>
    [
      [-p.w / 2, h0],
      [p.w / 2, h0],
      [p.w / 2, h1],
      [-p.w / 2, h1],
    ].map(([l, h]) => add(add(o, mul(left, l as number)), mul(up, h as number)));
  return { s: ring(p.a), e: ring(p.b) };
}

/** Viditelné stěny hranolu v izometrii. */
function prismFaces(p: Prism, index: number, v: View): (Face & { depth: number })[] {
  const VIEW = axes(v).view;
  const iso = (q: P3) => project(q, v);
  const { s, e } = corners(p);
  const quads: [P3[], boolean][] = [
    [[...s].reverse(), true],
    [e, true],
    ...[0, 1, 2, 3].map((i): [P3[], boolean] => {
      const j = (i + 1) % 4;
      return [[s[i] as P3, s[j] as P3, e[j] as P3, e[i] as P3], false];
    }),
  ];
  const c = mul(add(p.a, p.b), 0.5);
  return quads.flatMap(([q, cap]) => {
    const n = cross(sub(q[1] as P3, q[0] as P3), sub(q[2] as P3, q[0] as P3));
    const centre = mul(
      q.reduce((m, x) => add(m, x), [0, 0, 0] as P3),
      1 / 4,
    );
    // Normála ven z hranolu (podle středu hranolu), stěna je vidět, když míří k pozorovateli.
    const out = dot(n, sub(centre, c)) >= 0 ? n : mul(n, -1);
    if (dot(out, VIEW) <= 1e-9) return [];
    return [{ pts: q.map(iso), cap, kind: p.kind, index, depth: dot(centre, VIEW) }];
  });
}

/** Viditelné stěny všech hranolů seřazené od nejvzdálenější (malířův algoritmus po stěnách). */
export function sceneFaces(prisms: readonly Prism[], v: View = ISO): Face[] {
  return prisms
    .flatMap((p, i) => prismFaces(p, i, v))
    .sort((x, y) => x.depth - y.depth)
    .map(({ depth: _d, ...f }) => f);
}

/** Rámeček výkresu (viewBox) s okrajem. */
export function sceneBox(
  prisms: readonly Prism[],
  pad: number,
  v: View = ISO,
): [number, number, number, number] {
  const pts = prisms.flatMap((p) => {
    const c = corners(p);
    return [...c.s, ...c.e].map((q) => project(q, v));
  });
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const [x0, y0] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  return [x0, y0, Math.max(...xs) - x0 + pad, Math.max(...ys) - y0 + pad];
}

/** Kóty průřezu na čele hranolu (šířka po spodní hraně, výška po boční) – body ve 2D. */
export function capDims(p: Prism, off: number, v: View = ISO): { w: [P2, P2]; h: [P2, P2] } {
  const iso = (q: P3) => project(q, v);
  const { e } = corners(p);
  const down: P3 = [0, 0, -off];
  const [c0, c1, c2] = [e[0] as P3, e[1] as P3, e[2] as P3];
  const side = norm(sub(c1, c0));
  return {
    w: [iso(add(c0, down)), iso(add(c1, down))],
    h: [iso(add(c1, mul(side, off))), iso(add(c2, mul(side, off)))],
  };
}
