// Políčka úseku plochy (návrh dělení ploch 3.4, etapa D2): mřížka ze všech poloh čar, konců úseček
// a průsečíků šikmých čar; šikmá čára políčko mřížky rozřízne na konvexní kusy (uvnitř políčka se šikmé
// čáry nekříží – průsečíky jsou uzly mřížky). Sousedství = společná hrana kladné délky, s úsečkou, která
// na ní leží (null = nic nedělí). Bez šikmých čar jsou políčka obdélníky jako v D1.
import type { Vec2 } from '../geometry/index.ts';
import { clipParam, crossParam, pointAt, sideOf, uEnd, uStart } from './line.ts';
import { EPS, segLine, type RunExtent, type Seg } from './segments.ts';

/** Políčko: obálka (u0…v1) a u kusu rozříznutého šikmou čarou i obrys `poly` (proti směru hodinek). */
export interface CellRect {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  readonly poly?: readonly Vec2[];
}

/** Společná hrana dvou políček (indexy v `tiles`) a úsečka na ní (null = volný přechod). */
export interface TileLink {
  readonly a: number;
  readonly b: number;
  readonly seg: string | null;
  readonly p: Vec2;
  readonly q: Vec2;
}

export interface TileSet {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  readonly tiles: readonly CellRect[];
  /** Políčka v obdélníku mřížky [i][j] (sloupec, řada). */
  readonly byRect: readonly (readonly (readonly number[])[])[];
  readonly links: readonly TileLink[];
}

/** Seřazené různé hodnoty. */
function stops(values: readonly number[]): number[] {
  const s = values.filter(Number.isFinite).sort((a, b) => a - b);
  return s.filter((x, i) => i === 0 || x - (s[i - 1] as number) > EPS);
}

/** Obrys políčka (obdélník nebo `poly`). */
export const tileRing = (r: CellRect): readonly Vec2[] =>
  r.poly ?? [
    { x: r.u0, y: r.v0 },
    { x: r.u1, y: r.v0 },
    { x: r.u1, y: r.v1 },
    { x: r.u0, y: r.v1 },
  ];

/** Plocha políčka (mm²). */
export function tileArea(r: CellRect): number {
  if (!r.poly) return (r.u1 - r.u0) * (r.v1 - r.v0);
  let s = 0;
  r.poly.forEach((p, i) => {
    const q = r.poly?.[(i + 1) % (r.poly?.length ?? 1)] as Vec2;
    s += p.x * q.y - q.x * p.y;
  });
  return Math.abs(s) / 2;
}

/** Těžiště políčka (u obdélníku střed). */
export function tileCentre(r: CellRect): Vec2 {
  if (!r.poly) return { x: (r.u0 + r.u1) / 2, y: (r.v0 + r.v1) / 2 };
  const n = r.poly.length;
  return {
    x: r.poly.reduce((s, p) => s + p.x, 0) / n,
    y: r.poly.reduce((s, p) => s + p.y, 0) / n,
  };
}

const boxOf = (poly: readonly Vec2[]): CellRect => ({
  u0: Math.min(...poly.map((p) => p.x)),
  u1: Math.max(...poly.map((p) => p.x)),
  v0: Math.min(...poly.map((p) => p.y)),
  v1: Math.max(...poly.map((p) => p.y)),
  poly,
});

/** Rozřízne konvexní mnohoúhelník přímkou úsečky `s` na dva (levý, pravý), nebo null. */
function splitPoly(poly: readonly Vec2[], s: Seg): [Vec2[], Vec2[]] | null {
  const l = segLine(s);
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec2;
    const sp = sideOf(l, p);
    const sq = sideOf(l, q);
    if (sp >= -1e-6) left.push(p);
    if (sp <= 1e-6) right.push(p);
    if ((sp > 1e-6 && sq < -1e-6) || (sp < -1e-6 && sq > 1e-6)) {
      const k = sp / (sp - sq);
      const x = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
      left.push(x);
      right.push(x);
    }
  });
  const ok = (a: Vec2[]) => a.length >= 3 && tileArea(boxOf(a)) > 1;
  return ok(left) && ok(right) ? [left, right] : null;
}

const inPoly = (poly: readonly Vec2[], p: Vec2) =>
  poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-3;
  });

/** Kusy obdélníku mřížky po šikmých čarách `free`. */
function cutRect(r: CellRect, free: readonly Seg[]): CellRect[] {
  let pieces: Vec2[][] = [[...tileRing(r)]];
  for (const s of free) {
    const l = segLine(s);
    const c = clipParam(l, r);
    if (!c) continue;
    const t0 = Math.max(c[0], s.a);
    const t1 = Math.min(c[1], s.b);
    if (t1 - t0 <= EPS) continue;
    const mid = pointAt(l, (t0 + t1) / 2);
    const k = pieces.findIndex((poly) => inPoly(poly, mid));
    const piece = pieces[k];
    const cut = piece && splitPoly(piece, s);
    if (cut) pieces = [...pieces.slice(0, k), ...cut, ...pieces.slice(k + 1)];
  }
  return pieces.length === 1 ? [r] : pieces.map(boxOf);
}

/** Leží úsek p–q celý na úsečce `s`? */
function onSeg(s: Seg, p: Vec2, q: Vec2): boolean {
  const l = segLine(s);
  const len = Math.hypot(s.q.x - s.p.x, s.q.y - s.p.y);
  return [p, q].every((x) => {
    const t = (x.x - s.p.x) * l.d.x + (x.y - s.p.y) * l.d.y;
    return Math.abs(sideOf(l, x)) <= EPS && t >= -EPS && t <= len + EPS;
  });
}

/** Společná hrana obrysů dvou políček (opačně orientované, kolineární hrany), nebo null. */
function sharedEdge(a: readonly Vec2[], b: readonly Vec2[]): [Vec2, Vec2] | null {
  for (let i = 0; i < a.length; i++) {
    const p = a[i] as Vec2;
    const q = a[(i + 1) % a.length] as Vec2;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (len <= EPS) continue;
    const d = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
    const l = { o: p, d };
    for (let j = 0; j < b.length; j++) {
      const r = b[j] as Vec2;
      const s = b[(j + 1) % b.length] as Vec2;
      if (Math.abs(sideOf(l, r)) > 0.05 || Math.abs(sideOf(l, s)) > 0.05) continue;
      const tr = (r.x - p.x) * d.x + (r.y - p.y) * d.y;
      const ts = (s.x - p.x) * d.x + (s.y - p.y) * d.y;
      const lo = Math.max(0, Math.min(tr, ts));
      const hi = Math.min(len, Math.max(tr, ts));
      if (hi - lo > EPS) return [pointAt(l, lo), pointAt(l, hi)];
    }
  }
  return null;
}

/** Průsečíky šikmých úseček se všemi ostatními (uzly mřížky). */
function crossings(segs: readonly Seg[]): Vec2[] {
  const free = segs.filter((s) => s.dir === 'free');
  const out: Vec2[] = [];
  for (const f of free)
    for (const s of segs) {
      if (s === f) continue;
      const lf = segLine(f);
      const t = crossParam(lf, segLine(s));
      if (t === null || t < f.a - EPS || t > f.b + EPS) continue;
      const x = pointAt(lf, t);
      if (onSeg(s, x, x)) out.push(x);
    }
  return out;
}

/** Políčka úseku z úseček čar a hranic zón. */
export function computeTiles(segs: readonly Seg[], ext: RunExtent): TileSet {
  const ends = segs.flatMap((s) => [s.p, s.q]);
  const nodes = [...ends, ...crossings(segs)];
  const xs = stops([uStart(ext), uEnd(ext), ...nodes.map((p) => p.x)]).filter(
    (x) => x >= uStart(ext) - EPS && x <= uEnd(ext) + EPS,
  );
  const ys = stops([ext.vb, ext.vt, ...nodes.map((p) => p.y)]).filter(
    (y) => y >= ext.vb - EPS && y <= ext.vt + EPS,
  );
  const free = segs.filter((s) => s.dir === 'free');
  const tiles: CellRect[] = [];
  // Řady zdola, v řadě zleva (pořadí buněk jako v D1).
  const byRect: number[][][] = xs.slice(1).map(() => []);
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++) {
      const r = {
        u0: xs[i] as number,
        u1: xs[i + 1] as number,
        v0: ys[j] as number,
        v1: ys[j + 1] as number,
      };
      const list = free.length ? cutRect(r, free) : [r];
      (byRect[i] as number[][])[j] = list.map((t) => tiles.push(t) - 1);
    }
  return { xs, ys, tiles, byRect, links: tileLinks(tiles, byRect, segs) };
}

/** Sousedství políček ve stejném a sousedním obdélníku mřížky. */
function tileLinks(
  tiles: readonly CellRect[],
  byRect: readonly (readonly (readonly number[])[])[],
  segs: readonly Seg[],
) {
  const links: TileLink[] = [];
  const at = (i: number, j: number) => byRect[i]?.[j] ?? [];
  const add = (a: number, b: number) => {
    const ta = tiles[a] as CellRect;
    const tb = tiles[b] as CellRect;
    const e = sharedEdge(tileRing(ta), tileRing(tb));
    if (!e) return;
    const s = segs.find((x) => onSeg(x, e[0], e[1]));
    links.push({ a, b, seg: s?.id ?? null, p: e[0], q: e[1] });
  };
  byRect.forEach((col, i) =>
    col.forEach((list, j) => {
      list.forEach((a, n) => list.slice(n + 1).forEach((b) => add(a, b)));
      for (const a of list) {
        for (const b of at(i + 1, j)) add(a, b);
        for (const b of at(i, j + 1)) add(a, b);
      }
    }),
  );
  return links;
}

/** Index políčka, do kterého padne bod (u, v), nebo −1. */
export function tileAt(t: TileSet, u: number, v: number): number {
  const i = t.xs.findIndex(
    (x, k) => k + 1 < t.xs.length && u >= x - EPS && u <= (t.xs[k + 1] as number) + EPS,
  );
  const j = t.ys.findIndex(
    (y, k) => k + 1 < t.ys.length && v >= y - EPS && v <= (t.ys[k + 1] as number) + EPS,
  );
  const list = i < 0 || j < 0 ? [] : (t.byRect[i]?.[j] ?? []);
  if (list.length <= 1) return list[0] ?? -1;
  const p = { x: u, y: v };
  return list.find((k) => inPoly(tileRing(t.tiles[k] as CellRect), p)) ?? (list[0] as number);
}

/** Úsek u, kde políčko protíná vodorovná přímka ve výšce y (šikmé políčko podle obrysu), nebo null. */
export function rowSpan(r: CellRect, y: number): readonly [number, number] | null {
  if (!(r.v0 <= y && r.v1 > y)) return null;
  const poly = r.poly;
  if (!poly) return [r.u0, r.u1];
  const xs: number[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) return;
    xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  });
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}
