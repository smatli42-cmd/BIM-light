// Řady čar (fronta-nalezu-2 PM5-8, PK-12): lamely kreslené jen svislými (vodorovnými) čarami netvoří uzavřené
// obrysy, takže je findRows nenajde. Řada = aspoň 6 rovnoběžných čar stejného rozsahu ve stálé rozteči
// (každá čára hranou pole) nebo ve střídavých rozestupech (lamela + mezera). Jen fakta: co je lamela, rozhodne AI.
import { itemEdges } from './outline-edges.ts';
import type { RefItem } from './types.ts';

/** Nejméně čar v řadě (3 lamely po dvou hranách). */
export const LINE_ROW_MIN = 6;

export interface RefLineRow {
  /** Počet čar v řadě. */
  readonly lines: number;
  /** Rozteč opakování (skutečné mm): stálý rozestup, nebo součet dvou střídavých. */
  readonly pitch: number;
  /** Rozestupy v pořadí od první čáry: [rozteč], nebo [první, druhý] při střídání (lamela, mezera). */
  readonly steps: readonly number[];
  /** Délka čar (skutečné mm). */
  readonly length: number;
  /** Osa, podél které se čáry opakují (svislé čáry → x). */
  readonly axis: 'x' | 'y';
  readonly ids: readonly number[];
}

interface AxisLine {
  readonly axis: 'x' | 'y';
  readonly pos: number;
  readonly from: number;
  readonly to: number;
  readonly id: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Svislé a vodorovné úsečky otevřených položek (uzavřené obrysy hlásí řady obrysů `rows`). */
function axisLines(items: readonly RefItem[], tol: number): AxisLine[] {
  const open = items.filter((it) => !(it.kind === 'polyline' && it.closed));
  return open.flatMap(itemEdges).flatMap((e): AxisLine[] => {
    if (e.k !== 0) return [];
    const [dx, dy] = [Math.abs(e.b.x - e.a.x), Math.abs(e.b.y - e.a.y)];
    if (dx <= tol && dy > tol) {
      const [from, to] = [Math.min(e.a.y, e.b.y), Math.max(e.a.y, e.b.y)];
      return [{ axis: 'x', pos: (e.a.x + e.b.x) / 2, from, to, id: e.src }];
    }
    if (dy <= tol && dx > tol) {
      const [from, to] = [Math.min(e.a.x, e.b.x), Math.max(e.a.x, e.b.x)];
      return [{ axis: 'y', pos: (e.a.y + e.b.y) / 2, from, to, id: e.src }];
    }
    return [];
  });
}

/** Skupiny čar stejné osy a rozsahu (porovnání s prvním členem), seřazené podle polohy, bez dvojic. */
function sameSpan(lines: readonly AxisLine[], tol: number): AxisLine[][] {
  const groups: AxisLine[][] = [];
  for (const l of lines) {
    const g = groups.find((x) => {
      const f = x[0] as AxisLine;
      return f.axis === l.axis && Math.abs(f.from - l.from) <= tol && Math.abs(f.to - l.to) <= tol;
    });
    if (g) g.push(l);
    else groups.push([l]);
  }
  return groups.map((g) =>
    [...g]
      .sort((a, b) => a.pos - b.pos)
      .filter((l, i, s) => i === 0 || l.pos - (s[i - 1] as AxisLine).pos > tol),
  );
}

/** Nejdelší pravidelný úsek od indexu i: počet čar a perioda (1 = stálý rozestup, 2 = střídavý). */
function runAt(steps: readonly number[], i: number, tol: number): { n: number; period: 1 | 2 } {
  const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(2 * tol, 0.01 * Math.max(a, b));
  const len = (p: number) => {
    let k = i + p;
    while (k < steps.length && same(steps[k] as number, steps[k - p] as number)) k++;
    return Math.min(k, steps.length) - i + 1;
  };
  const [one, two] = [len(1), len(2)];
  return one >= two - 1 ? { n: one, period: 1 } : { n: two, period: 2 };
}

/** Řady čar (aspoň LINE_ROW_MIN), nejvíc čar první; rozměry ve skutečných mm podle měřítka. */
export function findLineRows(items: readonly RefItem[], scale: number, tol: number): RefLineRow[] {
  const rows: RefLineRow[] = [];
  for (const g of sameSpan(axisLines(items, tol), 2 * tol)) {
    const steps = g.slice(1).map((l, k) => l.pos - (g[k] as AxisLine).pos);
    for (let i = 0; i + LINE_ROW_MIN - 1 <= steps.length;) {
      const run = runAt(steps, i, tol);
      if (run.n < LINE_ROW_MIN) {
        i++;
        continue;
      }
      const part = g.slice(i, i + run.n);
      const st = steps.slice(i, i + run.period).map((s) => r1(s * scale));
      const f = part[0] as AxisLine;
      rows.push({
        lines: run.n,
        pitch: r1(st.reduce((s, x) => s + x, 0)),
        steps: st,
        length: r1((f.to - f.from) * scale),
        axis: f.axis,
        ids: [...new Set(part.map((l) => l.id))],
      });
      i += run.n - 1;
    }
  }
  return rows.sort((a, b) => b.lines - a.lines);
}
