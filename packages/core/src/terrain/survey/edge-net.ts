// Povinné hrany připravené pro síť (navrh-teren kap. 5): body do 1 cm splynou, čáry se rozdělí v bodech, které na nich
// leží, a v místech, kde se kříží. Bez toho by knihovna povinných hran selhala.
import { PlaneHash } from './hash.ts';
import type { Strand } from './edges.ts';
import type { Point3 } from './tin.ts';

/** Místo, kde se dvě hrany kříží, a výška každé z nich. */
export interface Crossing {
  readonly a: string;
  readonly b: string;
  readonly at: readonly [e: number, n: number];
  readonly za: number;
  readonly zb: number;
}
export interface EdgeNet {
  readonly points: readonly Point3[];
  readonly links: readonly (readonly [number, number])[];
  readonly crossings: readonly Crossing[];
}

/** Bližší místa jsou jedno (m). */
const SAME = 0.01;
/** Jak blízko čáry bod leží na ní (m). */
const ON = 0.002;
/** Menší rozdíl výšek při křížení je zaokrouhlení (m). */
export const CROSS_TOLERANCE = 0.02;

interface Link {
  readonly i: number;
  readonly j: number;
  readonly strand: Strand;
}

/** Body sítě s hledáním podle polohy. */
class Nodes {
  readonly list: Point3[] = [];
  private readonly cells = new Map<string, number[]>();

  constructor(points: readonly Point3[]) {
    for (const p of points) this.push(p);
  }

  private key = (e: number, n: number) => `${Math.floor(e / 0.05)} ${Math.floor(n / 0.05)}`;

  push(p: Point3): number {
    const k = this.key(p[0], p[1]);
    const cell = this.cells.get(k);
    const i = this.list.push(p) - 1;
    if (cell) cell.push(i);
    else this.cells.set(k, [i]);
    return i;
  }

  /** Bod na místě, nebo nový. */
  at(p: Point3): number {
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1])
        for (const i of this.cells.get(this.key(p[0] + a * 0.05, p[1] + b * 0.05)) ?? []) {
          const q = this.list[i] as Point3;
          if (Math.hypot(q[0] - p[0], q[1] - p[1]) <= SAME) return i;
        }
    return this.push(p);
  }
}

class Weaver {
  readonly nodes: Nodes;
  links: Link[] = [];
  readonly crossings: Crossing[] = [];
  /** Ohlášená místa každé dvojice hran. */
  private readonly places = new Map<string, Point3[]>();

  constructor(points: readonly Point3[]) {
    this.nodes = new Nodes(points);
  }

  private p = (i: number) => this.nodes.list[i] as Point3;

  private report(a: Strand, b: Strand, at: Point3, za: number, zb: number) {
    if (a.id === b.id) return;
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    const list = this.places.get(key) ?? [];
    const known = list.some((c) => Math.hypot(c[0] - at[0], c[1] - at[1]) < 0.5);
    if (!known) this.places.set(key, [...list, at]);
    if (!known) this.crossings.push({ a: a.id, b: b.id, at: [at[0], at[1]], za, zb });
  }

  add(strand: Strand) {
    let last = -1;
    for (const p of strand.points) {
      const i = this.nodes.at(p);
      if (last >= 0 && i !== last) this.links.push({ i: last, j: i, strand });
      last = i;
    }
  }

  /** Rozdělí čáry body, které na nich leží; true = něco se změnilo. */
  splitAtNodes(): boolean {
    const used = new Set(this.links.flatMap((l) => [l.i, l.j]));
    const owner = new Map<number, Strand>();
    for (const l of this.links) for (const i of [l.i, l.j]) if (!owner.has(i)) owner.set(i, l.strand);
    const hash = new PlaneHash(this.nodes.list.map((_, i) => i), 5, (i) => [this.p(i)[0], this.p(i)[1]]); // prettier-ignore
    let changed = false;
    this.links = this.links.flatMap((l): Link[] => {
      const [a, b] = [this.p(l.i), this.p(l.j)];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const len = Math.hypot(dx, dy);
      const on = hash.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len / 2 + ON).flatMap((i) => {
        if (i === l.i || i === l.j) return [];
        const q = this.p(i);
        const k = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (len * len);
        const off = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / len;
        return k > 0 && k < 1 && off <= ON ? [{ i, k }] : [];
      });
      if (!on.length) return [l];
      changed = true;
      for (const { i, k } of on) {
        const [q, z] = [this.p(i), a[2] + (b[2] - a[2]) * k];
        const other = owner.get(i);
        if (used.has(i) && other && Math.abs(q[2] - z) > CROSS_TOLERANCE) this.report(l.strand, other, q, z, q[2]); // prettier-ignore
      }
      const stops = [l.i, ...on.sort((x, y) => x.k - y.k).map((x) => x.i), l.j];
      return stops.slice(1).map((j, k) => ({ i: stops[k] as number, j, strand: l.strand }));
    });
    return changed;
  }

  /** Rozdělí zkřížené čáry ve společném bodě; true = nějaké byly. */
  splitCrossings(): boolean {
    const cuts = new Map<Link, { i: number; k: number }[]>();
    const cut = (l: Link, i: number, k: number) => {
      if (i !== l.i && i !== l.j) cuts.set(l, [...(cuts.get(l) ?? []), { i, k }]);
    };
    const box = (l: Link) => {
      const [a, b] = [this.p(l.i), this.p(l.j)];
      return { l, a, b, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }; // prettier-ignore
    };
    const list = this.links.map(box).sort((a, b) => a.x0 - b.x0);
    list.forEach((s, k) => {
      for (let m = k + 1; m < list.length; m++) {
        const t = list[m] as (typeof list)[number];
        if (t.x0 > s.x1) break;
        if (t.y0 > s.y1 || t.y1 < s.y0) continue;
        if ([t.l.i, t.l.j].some((i) => i === s.l.i || i === s.l.j)) continue;
        const [dx, dy, ex, ey] = [s.b[0] - s.a[0], s.b[1] - s.a[1], t.b[0] - t.a[0], t.b[1] - t.a[1]];
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const [wx, wy] = [t.a[0] - s.a[0], t.a[1] - s.a[1]];
        const [u, v] = [(wx * ey - wy * ex) / den, (wx * dy - wy * dx) / den];
        if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
        const [za, zb] = [s.a[2] + (s.b[2] - s.a[2]) * u, t.a[2] + (t.b[2] - t.a[2]) * v];
        // Zídka je pevná, hrana svahu se jí přizpůsobí; dvě stejně silné hrany se sejdou uprostřed.
        const [wa, wb] = [s.l.strand.wall, t.l.strand.wall];
        const z = wa === wb ? (za + zb) / 2 : wa ? za : zb;
        const at: Point3 = [s.a[0] + dx * u, s.a[1] + dy * u, z];
        const i = this.nodes.at(at);
        cut(s.l, i, u);
        cut(t.l, i, v);
        this.report(s.l.strand, t.l.strand, at, za, zb);
      }
    });
    if (!cuts.size) return false;
    this.links = this.links.flatMap((l): Link[] => {
      const stops = [l.i, ...(cuts.get(l) ?? []).sort((x, y) => x.k - y.k).map((x) => x.i), l.j];
      return stops
        .slice(1)
        .map((j, k) => ({ i: stops[k] as number, j, strand: l.strand }))
        .filter((x) => x.i !== x.j);
    });
    return true;
  }
}

/** Body a povinné hrany bez křížení; body zaměření si výšku nechají vždy. */
export function weave(points: readonly Point3[], strands: readonly Strand[]): EdgeNet {
  const w = new Weaver(points);
  for (const s of strands) w.add(s);
  // Rozdělení čáru nepatrně ohne, proto znovu, dokud se něco mění.
  for (let round = 0; round < 6; round++) {
    const [a, b] = [w.splitAtNodes(), w.splitCrossings()];
    if (!a && !b) break;
  }
  const seen = new Set<string>();
  const links = w.links.flatMap(({ i, j }): [number, number][] => {
    const key = i < j ? `${i} ${j}` : `${j} ${i}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [[i, j]];
  });
  return { points: w.nodes.list, links, crossings: w.crossings };
}
