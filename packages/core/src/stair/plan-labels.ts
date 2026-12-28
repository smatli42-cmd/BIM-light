// Popis a čísla stupňů v půdorysu schodiště (ČSN 01 3420; navrh-schodiste-2 část 5.1, rozhodnutí U2, doplňky
// E7, E10). Popis „n × h × b“ u každého ramene nad výstupní čarou (volba položky: jeden za celé schodiště);
// výstupní stupeň jiné délky „+ h × b“; v podlaží nad se popis nekreslí. Čísla jen prvního a posledního stupně
// ramene (volba: všechny). Písmo v mm papíru (základ 29), barva z funkce grafiky (základ 11).
import type { Primitive } from '../drawing/primitives.ts';
import { add, angleOf, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { StairPlanContext } from './draw.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun, StairTread } from './layout.ts';
import { exitStep } from './plan-lines.ts';
import { labelPlace, readable } from './plan-mark.ts';
import { polygonCentroid } from './polyline.ts';
import type { StairSymbol } from './symbol.ts';

type Src = (role: string) => { elementId: string; role: string };

export { readable } from './plan-mark.ts';

const mm = (x: number) => (Math.round(x * 10) / 10).toString().replace('.', ',');

/** Popis ramene podle ČSN 01 3420: „9 × 166,7 × 296“ (h na 0,1 mm, desetinná čárka). */
export const flightLabel = (n: number, h: number, b: number): string => `${n} × ${mm(h)} × ${Math.round(b)}`;

/** Popis ramene; výstupní stupeň (E7) jiné délky než ostatní: „8 × 166,7 × 296 + 166,7 × 240“. */
export function runLabel(r: StairRun): string {
  if (!exitStep(r) || r.treads < 2) return flightLabel(r.risers, r.rise, r.going);
  const [a, b] = [r.edges[r.treads - 1], r.edges[r.treads]] as [[Vec2, Vec2], [Vec2, Vec2]];
  const exit = dist(mul(add(a[0], a[1]), 0.5), mul(add(b[0], b[1]), 0.5));
  const others = (r.going * r.treads - exit) / (r.treads - 1);
  if (Math.abs(exit - others) < 1) return flightLabel(r.risers, r.rise, r.going);
  return `${flightLabel(r.risers - 1, r.rise, others)} + ${mm(r.rise)} × ${Math.round(exit)}`;
}

/** Text nad výstupní čarou ramene uprostřed první přímé části; ruční úprava `key` posune a otočí (E11). */
function labelAt(
  r: StairRun,
  key: number,
  text: string,
  ctx: StairPlanContext,
  color: string,
  src: Src,
): Primitive {
  const h = ctx.sizes.labelText;
  const { at, angle } = labelPlace(r, h * ctx.scale, ctx.mark?.labels?.[String(key)]);
  return {
    kind: 'text',
    at,
    text,
    heightMm: h,
    angle,
    color,
    source: src('popis schodiště'),
  };
}

/** Popisy ramen (nebo jeden za celé schodiště) a čísla stupňů. */
export function planLabels(
  g: StairGeometry,
  ctx: StairPlanContext,
  { label, numbers }: Pick<StairSymbol, 'label' | 'numbers'>,
  eff: ResolvedEffect,
  src: Src,
): Primitive[] {
  const runs = g.layout.runs;
  const out: Primitive[] = [];
  // E10: v podlaží nad (ctx.cutZ null) se popis nekreslí.
  if (ctx.cutZ !== null && label && runs[0]) {
    if (label === 'whole') {
      const text = flightLabel(g.steps.risers, g.steps.riser, g.steps.tread);
      out.push(labelAt(runs[0], 0, text, ctx, eff.lineColor, src));
    } else
      for (const r of runs)
        if (r.risers > 0) out.push(labelAt(r, r.index, runLabel(r), ctx, eff.lineColor, src));
  }
  if (!numbers) return out;
  const ends = new Set(runs.flatMap((r) => endNumbers(g.layout.treads, r.index)));
  for (const t of g.layout.treads)
    if (numbers.which === 'all' || ends.has(t.number)) out.push(treadNumber(t, runs[t.run], ctx, eff, src));
  return out;
}

/** Čísla prvního a posledního stupně ramene. */
function endNumbers(treads: readonly StairTread[], run: number): number[] {
  const own = treads.filter((t) => t.run === run).map((t) => t.number);
  return own.length ? [Math.min(...own), Math.max(...own)] : [];
}

/** Číslo stupně: přímý stupeň na opačné straně výstupní čáry, než je popis ramene (NZ5-1), kosý v těžišti nášlapu kolmo k přední hraně. */
function treadNumber(
  t: StairTread,
  run: StairRun | undefined,
  ctx: StairPlanContext,
  eff: ResolvedEffect,
  src: Src,
): Primitive {
  const h = ctx.sizes.labelText * 0.8;
  const text = String(t.number + (ctx.numberOffset ?? 0));
  const base = { kind: 'text', text, heightMm: h, color: eff.lineColor } as const;
  if (!run || run.winders) {
    const o = t.outline;
    const front = norm(sub(o[0] as Vec2, o[o.length - 1] as Vec2));
    return {
      ...base,
      at: polygonCentroid(o),
      angle: readable(angleOf(leftNormal(front))),
      source: src('číslo stupně'),
    };
  }
  const [a, b, c, d] = t.outline as [Vec2, Vec2, Vec2, Vec2];
  const center = mul(add(add(a, b), add(c, d)), 0.25);
  const angle = readable(angleOf(run.dir));
  // Popis je nad čarou ve směru čtení (plan-mark.ts labelPlace), číslo pod ní.
  const down = { x: Math.sin(angle), y: -Math.cos(angle) };
  return {
    ...base,
    at: add(center, mul(down, run.width / 4)),
    angle,
    source: src('číslo stupně'),
  };
}
