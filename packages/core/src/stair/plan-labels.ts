// Popis a čísla stupňů v půdorysu schodiště (ČSN 01 3420; navrh-schodiste-2 část 5.1, rozhodnutí U2, doplňky
// E7, E10). Popis „n × h × b“ u každého ramene nad výstupní čarou (volba stylu: jeden za celé schodiště, žádný);
// výstupní stupeň jiné délky „+ h × b“; v podlaží nad se popis nekreslí. Čísla jen prvního a posledního stupně
// ramene (volba: všechny, žádná). Písmo v mm papíru (základ 29), barva z funkce grafiky (základ 11).
import type { Primitive } from '../drawing/primitives.ts';
import { add, angleOf, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { StairPlanContext } from './draw.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun, StairTread } from './layout.ts';
import { exitStep, runWalk } from './plan-lines.ts';
import { polygonCentroid } from './polyline.ts';

type Src = (role: string) => { elementId: string; role: string };

/** Čitelný úhel textu (zdola nebo zprava). */
export const readable = (a: number) => (a > Math.PI / 2 + 1e-6 || a <= -Math.PI / 2 + 1e-6 ? a + Math.PI : a);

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

/** Text nad výstupní čarou ramene uprostřed první přímé části. */
function labelAt(r: StairRun, text: string, ctx: StairPlanContext, color: string, src: Src): Primitive {
  const w = runWalk(r);
  const [p, q] = [w[0] ?? r.start, w[1] ?? add(r.start, r.dir)];
  const d = norm(sub(q, p));
  const angle = readable(angleOf(d));
  const up = { x: -Math.sin(angle), y: Math.cos(angle) };
  const h = ctx.sizes.labelText;
  return {
    kind: 'text',
    at: add(mul(add(p, q), 0.5), mul(up, h * ctx.scale)),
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
  eff: ResolvedEffect,
  src: Src,
): Primitive[] {
  const { label, numbers } = ctx.symbol;
  const runs = g.layout.runs;
  const out: Primitive[] = [];
  // E10: v podlaží nad (ctx.cutZ null) se popis nekreslí.
  if (ctx.cutZ !== null && label !== 'none' && runs[0]) {
    if (label === 'whole') {
      const text = flightLabel(g.steps.risers, g.steps.riser, g.steps.tread);
      out.push(labelAt(runs[0], text, ctx, eff.lineColor, src));
    } else for (const r of runs) if (r.risers > 0) out.push(labelAt(r, runLabel(r), ctx, eff.lineColor, src));
  }
  if (numbers === 'none') return out;
  const ends = new Set(runs.flatMap((r) => endNumbers(g.layout.treads, r.index)));
  for (const t of g.layout.treads)
    if (numbers === 'all' || ends.has(t.number)) out.push(treadNumber(t, runs[t.run], ctx, eff, src));
  return out;
}

/** Čísla prvního a posledního stupně ramene. */
function endNumbers(treads: readonly StairTread[], run: number): number[] {
  const own = treads.filter((t) => t.run === run).map((t) => t.number);
  return own.length ? [Math.min(...own), Math.max(...own)] : [];
}

/** Číslo stupně: přímý stupeň vpravo od výstupní čáry, kosý v těžišti nášlapu kolmo k přední hraně. */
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
  return {
    ...base,
    at: add(center, mul(leftNormal(run.dir), -run.width / 4)),
    angle: readable(angleOf(run.dir)),
    source: src('číslo stupně'),
  };
}
