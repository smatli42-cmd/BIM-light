// Povrch terénu se zaměřením jako jedna síť trojúhelníků (m S-JTSK, m Bpv): zaměření, pás napojení a okolí ze sítí
// výšek. Kreslí se z ní 3D, vrstevnice, řez i odpovědi dotazu na výšku, takže všude vyjde stejné číslo.
import type { JtskPoint } from '../types.ts';
import type { Point3 } from './tin.ts';

export type MeshTriangle = readonly [Point3, Point3, Point3];

/** Tolerance polohy na hraně (m): přepočet z milimetrů stavby zaokrouhluje. */
const EPS = 1e-6;

const cross = (a: JtskPoint | Point3, b: JtskPoint | Point3, e: number, n: number) =>
  (b[0] - a[0]) * (n - a[1]) - (b[1] - a[1]) * (e - a[0]);

/** Výška trojúhelníku v bodě; mimo něj null. */
function heightIn([a, b, c]: MeshTriangle, e: number, n: number): number | null {
  const area = cross(a, b, c[0], c[1]);
  if (area <= 0) return null;
  const size = Math.sqrt(area);
  const [wa, wb, wc] = [cross(b, c, e, n), cross(c, a, e, n), cross(a, b, e, n)];
  const tol = -EPS * Math.max(size, 1);
  if (wa < tol || wb < tol || wc < tol) return null;
  // Od prvního vrcholu: v bodě geodeta vyjde jeho výška přesně.
  return a[2] + ((b[2] - a[2]) * wb + (c[2] - a[2]) * wc) / area;
}

export class TerrainMesh {
  readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
  private readonly size: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly bins: number[][] = [];

  constructor(
    readonly triangles: readonly MeshTriangle[],
    /** Kolik prvních trojúhelníků je zaměření; zbytek je napojení a okolí. */
    readonly surveyCount: number,
    /** Rozteč sítě pro hladké normály (m). */
    readonly step: number,
  ) {
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const t of triangles)
      for (const [e, n] of t) {
        b.x0 = Math.min(b.x0, e);
        b.x1 = Math.max(b.x1, e);
        b.y0 = Math.min(b.y0, n);
        b.y1 = Math.max(b.y1, n);
      }
    this.box = b;
    const area = triangles.length ? Math.max((b.x1 - b.x0) * (b.y1 - b.y0), 1) : 1;
    this.size = Math.max(Math.sqrt((area * 2) / Math.max(1, triangles.length)), Math.sqrt(area) / 500);
    this.cols = Math.max(1, Math.ceil((b.x1 - b.x0) / this.size));
    this.rows = Math.max(1, Math.ceil((b.y1 - b.y0) / this.size));
    triangles.forEach((t, k) => {
      const [i0, i1] = this.range(
        0,
        Math.min(t[0][0], t[1][0], t[2][0]),
        Math.max(t[0][0], t[1][0], t[2][0]),
      );
      const [j0, j1] = this.range(
        1,
        Math.min(t[0][1], t[1][1], t[2][1]),
        Math.max(t[0][1], t[1][1], t[2][1]),
      );
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) (this.bins[j * this.cols + i] ??= []).push(k);
    });
  }

  /** Sloupce nebo řádky přihrádek, do kterých úsek spadá. */
  private range(axis: 0 | 1, lo: number, hi: number): [number, number] {
    const [from, count] = axis ? [this.box.y0, this.rows] : [this.box.x0, this.cols];
    const at = (v: number) => Math.min(count - 1, Math.max(0, Math.floor((v - from) / this.size)));
    return [at(lo - EPS), at(hi + EPS)];
  }

  /** Výška v bodě (m Bpv); mimo terén null. Zaměření má přednost. */
  heightAt(e: number, n: number): number | null {
    const { x0, y0, x1, y1 } = this.box;
    if (e < x0 - EPS || e > x1 + EPS || n < y0 - EPS || n > y1 + EPS) return null;
    const [[i], [j]] = [this.range(0, e, e), this.range(1, n, n)];
    for (const k of this.bins[j * this.cols + i] ?? []) {
      const z = heightIn(this.triangles[k] as MeshTriangle, e, n);
      if (z !== null) return z;
    }
    return null;
  }

  /** Trojúhelníky, jejichž obálka zasahuje do obdélníku. */
  private near(a: JtskPoint, b: JtskPoint): Set<number> {
    const out = new Set<number>();
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / this.size));
    const at = (t: number): JtskPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let s = 0; s < steps; s++) {
      const [p, q] = [at(s / steps), at((s + 1) / steps)];
      const [i0, i1] = this.range(0, Math.min(p[0], q[0]), Math.max(p[0], q[0]));
      const [j0, j1] = this.range(1, Math.min(p[1], q[1]), Math.max(p[1], q[1]));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) for (const k of this.bins[j * this.cols + i] ?? []) out.add(k);
    }
    return out;
  }

  /** Místa na úsečce a–b, kde se láme povrch, jako seřazené t včetně 0 a 1. */
  breaks(a: JtskPoint, b: JtskPoint): number[] {
    const out = [0, 1];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    for (const k of this.near(a, b)) {
      const t = this.triangles[k] as MeshTriangle;
      t.forEach((p, i) => {
        const q = t[(i + 1) % 3] as Point3;
        const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) return;
        const [wx, wy] = [p[0] - a[0], p[1] - a[1]];
        const s = (wx * ey - wy * ex) / den;
        const u = (wx * dy - wy * dx) / den;
        if (s > 1e-9 && s < 1 - 1e-9 && u > -1e-9 && u < 1 + 1e-9) out.push(s);
      });
    }
    out.sort((x, y) => x - y);
    return out.filter((v, i) => i === 0 || v - (out[i - 1] as number) > 1e-9);
  }

  private edge: (readonly [Point3, Point3])[] | null = null;

  /** Vnější okraj sítě: hrany, za kterými žádný trojúhelník není. */
  get border(): readonly (readonly [Point3, Point3])[] {
    if (this.edge) return this.edge;
    const key = (p: Point3) => `${Math.round(p[0] * 1e4)} ${Math.round(p[1] * 1e4)}`;
    const open = new Map<string, readonly [Point3, Point3]>();
    for (const t of this.triangles)
      t.forEach((p, i) => {
        const q = t[(i + 1) % 3] as Point3;
        const [a, b] = [key(p), key(q)];
        if (!open.delete(`${b}|${a}`)) open.set(`${a}|${b}`, [p, q]);
      });
    return (this.edge = [...open.values()]);
  }
}
