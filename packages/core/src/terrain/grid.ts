// Síť výšek (navrh-teren kap. 4 a 5): uložení v centimetrech po 16 bitech, výška v bodě mezi body sítě.
import { fromBase64, toBase64 } from './base64.ts';
import { surveyBox } from './survey/points.ts';
import type { GridSource, JtskBox, TerrainSource } from './types.ts';

/** Nejvíc bodů jedné sítě (navrh-teren 9, bod 3). */
export const MAX_GRID_POINTS = 40_000;
/** Chybějící výška v uložené síti. */
const MISSING = 65_535;

export type GridHeights = Pick<GridSource, 'baseCm' | 'heights'>;

/** Výšky (m Bpv, null = chybí) do uloženého tvaru; rozdíl přes 650 m se do sítě nevejde (null). */
export function encodeHeights(z: readonly (number | null)[]): GridHeights | null {
  const cm = z.map((v) => (v === null ? null : Math.round(v * 100)));
  const known = cm.filter((v) => v !== null);
  if (!known.length) return null;
  const baseCm = known.reduce((a, b) => Math.min(a, b));
  const bytes = new Uint8Array(cm.length * 2);
  for (const [i, v] of cm.entries()) {
    const d = v === null ? MISSING : v - baseCm;
    if (v !== null && d >= MISSING) return null;
    bytes[2 * i] = d & 255;
    bytes[2 * i + 1] = d >> 8;
  }
  return { baseCm, heights: toBase64(bytes) };
}

const decoded = new WeakMap<GridSource, Float64Array>();

/** Výšky sítě v m Bpv po řádcích od jihozápadu; NaN = chybí. Poškozená data = samé NaN. */
export function gridHeights(g: GridSource): Float64Array {
  const done = decoded.get(g);
  if (done) return done;
  const bytes = fromBase64(g.heights);
  const out = new Float64Array(g.cols * g.rows).fill(NaN);
  if (bytes?.length === out.length * 2)
    for (let i = 0; i < out.length; i++) {
      const d = (bytes[2 * i] as number) | ((bytes[2 * i + 1] as number) << 8);
      if (d !== MISSING) out[i] = (g.baseCm + d) / 100;
    }
  decoded.set(g, out);
  return out;
}

/** Rozsah podkladu: celá síť, nebo body zaměření. */
export const gridBox = (g: TerrainSource): JtskBox =>
  g.kind === 'points'
    ? surveyBox(g)
    : { x0: g.x0, y0: g.y0, x1: g.x0 + (g.cols - 1) * g.step, y1: g.y0 + (g.rows - 1) * g.step };

/** Výška v bodě S-JTSK (m Bpv) přímkově mezi body sítě; mimo síť nebo u chybějících výšek null. */
export function gridHeightAt(g: GridSource, e: number, n: number): number | null {
  const [fx, fy] = [(e - g.x0) / g.step, (n - g.y0) / g.step];
  // Tolerance na okraji: přepočet z milimetrů stavby zaokrouhluje.
  const eps = 1e-6;
  if (fx < -eps || fy < -eps || fx > g.cols - 1 + eps || fy > g.rows - 1 + eps) return null;
  const i = Math.min(g.cols - 2, Math.max(0, Math.floor(fx)));
  const j = Math.min(g.rows - 2, Math.max(0, Math.floor(fy)));
  const [a, b] = [Math.min(1, Math.max(0, fx - i)), Math.min(1, Math.max(0, fy - j))];
  const z = gridHeights(g);
  const at = (q: number, r: number) => z[(j + r) * g.cols + i + q] as number;
  const parts: readonly [number, number][] = [
    [(1 - a) * (1 - b), at(0, 0)],
    [a * (1 - b), at(1, 0)],
    [(1 - a) * b, at(0, 1)],
    [a * b, at(1, 1)],
  ];
  // Bod s nulovou vahou nerozhoduje: na kraji dat platí výška přesně v bodě sítě.
  const used = parts.filter(([w]) => w > 1e-9);
  const sum = used.reduce((s, [w, v]) => s + w * v, 0);
  return Number.isFinite(sum) ? sum : null;
}

/** Nejnižší a nejvyšší výška sítě (m Bpv); bez výšek null. */
export function gridRange(g: GridSource): { min: number; max: number } | null {
  let [min, max] = [Infinity, -Infinity];
  for (const v of gridHeights(g)) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return min <= max ? { min, max } : null;
}

/** Výřez sítě: body uvnitř `box` (m S-JTSK). Bez jediné výšky nebo menší než 2 × 2 body = null. */
export function cropGrid(g: GridSource, box: JtskBox): GridSource | null {
  const eps = 1e-6;
  const lo = (v: number, o: number) => Math.max(0, Math.ceil((v - o) / g.step - eps));
  const hi = (v: number, o: number, n: number) => Math.min(n - 1, Math.floor((v - o) / g.step + eps));
  const [i0, i1] = [lo(box.x0, g.x0), hi(box.x1, g.x0, g.cols)];
  const [j0, j1] = [lo(box.y0, g.y0), hi(box.y1, g.y0, g.rows)];
  if (i1 <= i0 || j1 <= j0) return null;
  const z = gridHeights(g);
  const out: (number | null)[] = [];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const v = z[j * g.cols + i] as number;
      out.push(Number.isNaN(v) ? null : v);
    }
  const coded = encodeHeights(out);
  if (!coded) return null;
  const at = { x0: round2(g.x0 + i0 * g.step), y0: round2(g.y0 + j0 * g.step) };
  return { ...g, ...coded, ...at, cols: i1 - i0 + 1, rows: j1 - j0 + 1 };
}

export const round2 = (v: number) => Math.round(v * 100) / 100;
