// Prostorová mřížka bodů pro čištění listu (tisíce úseček – navrh-pdf-podklad 11, výkon): hledání koncových
// bodů v toleranci bez porovnávání každý s každým.
import type { Vec2 } from '../geometry/vec.ts';

export class PointGrid<T> {
  private readonly cells = new Map<string, { p: Vec2; v: T }[]>();

  constructor(private readonly cell: number) {}

  private key(ix: number, iy: number) {
    return `${ix},${iy}`;
  }

  add(p: Vec2, v: T) {
    const k = this.key(Math.floor(p.x / this.cell), Math.floor(p.y / this.cell));
    const list = this.cells.get(k);
    if (list) list.push({ p, v });
    else this.cells.set(k, [{ p, v }]);
  }

  /** Hodnoty s bodem do vzdálenosti tol (tol ≤ velikost buňky). */
  near(p: Vec2, tol: number): T[] {
    const ix = Math.floor(p.x / this.cell);
    const iy = Math.floor(p.y / this.cell);
    const out: T[] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const e of this.cells.get(this.key(ix + dx, iy + dy)) ?? [])
          if (Math.hypot(e.p.x - p.x, e.p.y - p.y) <= tol) out.push(e.v);
    return out;
  }
}

/** Sjednocení množin (union-find) pro shluky a uzly. */
export class UnionFind {
  private readonly parent: number[];

  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }

  find(i: number): number {
    let r = i;
    while (this.parent[r] !== r) r = this.parent[r] as number;
    let j = i;
    while (this.parent[j] !== r) {
      const next = this.parent[j] as number;
      this.parent[j] = r;
      j = next;
    }
    return r;
  }

  union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}
