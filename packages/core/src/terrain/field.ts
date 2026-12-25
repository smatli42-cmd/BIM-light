// Síť výšek v souřadnicích stavby: výška na trojúhelnících sítě, normála a vedení čáry po terénu.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Georeference } from '../model/types.ts';
import { gridHeights } from './grid.ts';
import { toJtsk, toLocal, toLocalZ } from './place.ts';
import type { GridSource } from './types.ts';

export type P3 = readonly [x: number, y: number, z: number];

/** Povrch, který se kreslí ve 3D: síť výšek, nebo společná síť se zaměřením (survey/mesh-field.ts). */
export interface TerrainField {
  /** Obrys oblasti (vypuklý, proti směru hodin). */
  readonly corners: Vec2[];
  /** Trojúhelníky povrchu v okolí oblasti. */
  triangles(region: readonly Vec2[]): Iterable<readonly [P3, P3, P3]>;
  height(p: Vec2): number;
  normal(p: Vec2): P3;
  breaks(a: Vec2, b: Vec2): number[];
  /** Skutečný okraj povrchu, když není obdélník. */
  readonly rim?: readonly (readonly [Vec2, Vec2])[];
}

/** Hladká normála plochy v bodě ze sklonu na délku `d` (mm) do stran. */
export function smoothNormal(height: (p: Vec2) => number, p: Vec2, d: number): P3 {
  const here = height(p);
  const slope = (ux: number, uy: number) => {
    const [a, b] = [height(vec(p.x - ux * d, p.y - uy * d)), height(vec(p.x + ux * d, p.y + uy * d))];
    const [lo, hi] = [Number.isNaN(a) ? here : a, Number.isNaN(b) ? here : b];
    const span = (Number.isNaN(a) ? 0 : d) + (Number.isNaN(b) ? 0 : d);
    return span ? (hi - lo) / span : 0;
  };
  const [gx, gy] = [slope(1, 0), slope(0, 1)];
  const len = Math.hypot(gx, gy, 1);
  return [-gx / len, -gy / len, 1 / len];
}

export class Field implements TerrainField {
  private readonly z: Float64Array;
  constructor(
    readonly grid: GridSource,
    private readonly g: Georeference,
  ) {
    this.z = gridHeights(grid);
  }

  /** Bod sítě (i, j) ve stavbě (mm); výška NaN = chybí. */
  node(i: number, j: number): P3 {
    const { x0, y0, step, cols } = this.grid;
    const p = toLocal(this.g, [x0 + i * step, y0 + j * step]);
    return [p.x, p.y, toLocalZ(this.g, this.z[j * cols + i] as number)];
  }

  /** Rohy sítě proti směru hodin. */
  get corners(): Vec2[] {
    const { cols, rows } = this.grid;
    const at = [[0, 0], [cols - 1, 0], [cols - 1, rows - 1], [0, rows - 1]] as const; // prettier-ignore
    return at.map(([i, j]) => vec(this.node(i, j)[0], this.node(i, j)[1]));
  }

  /** Poloha bodu stavby v síti (sloupec, řádek s desetinami). */
  cell(p: Vec2): [number, number] {
    const [e, n] = toJtsk(this.g, p);
    const { x0, y0, step } = this.grid;
    return [(e - x0) / step, (n - y0) / step];
  }

  /** Výška (mm od ±0,000) na trojúhelnících, které se kreslí; mimo síť NaN. */
  height(p: Vec2): number {
    const { cols, rows } = this.grid;
    const [fx, fy] = this.cell(p);
    if (fx < -1e-6 || fy < -1e-6 || fx > cols - 1 + 1e-6 || fy > rows - 1 + 1e-6) return NaN;
    const i = Math.min(cols - 2, Math.max(0, Math.floor(fx)));
    const j = Math.min(rows - 2, Math.max(0, Math.floor(fy)));
    const [a, b] = [fx - i, fy - j];
    const at = (q: number, r: number) => this.z[(j + r) * cols + i + q] as number;
    const [z00, z11] = [at(0, 0), at(1, 1)];
    const z =
      a >= b
        ? z00 + a * (at(1, 0) - z00) + b * (z11 - at(1, 0))
        : z00 + b * (at(0, 1) - z00) + a * (z11 - at(0, 1));
    return toLocalZ(this.g, z);
  }

  /** Hladká normála plochy v bodě (ze sklonu na délku jednoho pole). */
  normal(p: Vec2): P3 {
    return smoothNormal((q) => this.height(q), p, this.grid.step * 1000);
  }

  *triangles(region: readonly Vec2[]): Generator<readonly [P3, P3, P3]> {
    const { cols, rows } = this.grid;
    const at = region.map((p) => this.cell(p));
    const lo = (k: 0 | 1) => Math.max(0, Math.floor(Math.min(...at.map((q) => q[k]))));
    const hi = (k: 0 | 1, n: number) => Math.min(n - 1, Math.ceil(Math.max(...at.map((q) => q[k]))));
    for (let j = lo(1); j < hi(1, rows); j++)
      for (let i = lo(0); i < hi(0, cols); i++) {
        const [a, b, c, d] = [this.node(i, j), this.node(i + 1, j), this.node(i + 1, j + 1), this.node(i, j + 1)]; // prettier-ignore
        yield [a, b, c];
        yield [a, c, d];
      }
  }

  /** Místa na úsečce a–b, kde se láme povrch (hrany trojúhelníků), jako seřazené t včetně 0 a 1. */
  breaks(a: Vec2, b: Vec2): number[] {
    const [ax, ay] = this.cell(a);
    const [bx, by] = this.cell(b);
    const out = [0, 1];
    for (const [p, q] of [
      [ax, bx],
      [ay, by],
      [ax - ay, bx - by],
    ] as const) {
      // prettier-ignore
      if (Math.abs(q - p) < 1e-9) continue;
      for (let k = Math.ceil(Math.min(p, q)); k <= Math.max(p, q); k++) {
        const t = (k - p) / (q - p);
        if (t > 1e-9 && t < 1 - 1e-9) out.push(t);
      }
    }
    return out.sort((x, y) => x - y);
  }
}
