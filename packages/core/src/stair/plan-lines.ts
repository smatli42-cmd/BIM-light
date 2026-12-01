// Čáry schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–24): boky ramen, hrany stupňů (podstupnice),
// obrysy podest a výstupní čára; rozdělené šikmou čarou řezu na část pod rovinou řezu (plně) a nad ní
// (čárkovaně). Čára řezu leží v rameni, kde přední hrany stupňů dosáhnou roviny řezu; `angle` = odklon od
// kolmice k ose ramene (Ardit „Úhel čáry řezu“ 30°). Jen geometrie, grafiku dodá draw.ts.
import { add, cross, dot, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';

export type Part = 'below' | 'above';

export interface PlanLine {
  readonly points: readonly Vec2[];
  readonly part: Part;
  readonly role: string;
}

/** Čára řezu: bod na ose ramene a směr čáry. */
export interface BreakLine {
  readonly run: number;
  readonly at: Vec2;
  readonly dir: Vec2;
  /** Polovina délky čáry přes šířku ramene. */
  readonly half: number;
}

const runEnd = (r: StairRun, b: number) => add(r.start, mul(r.dir, r.treads * b));

/** Kde rovina řezu (z nad ±0) protne přední hrany stupňů; null = celé schodiště pod rovinou. */
export function breakLine(g: StairGeometry, cutZ: number, width: number, angleDeg: number): BreakLine | null {
  const { riser: h, tread: b } = g.steps;
  for (const r of g.layout.runs) {
    const zEnd = r.zStart + r.risers * h;
    if (cutZ >= zEnd) continue;
    const u = Math.min(r.treads * b, Math.max(0, ((cutZ - r.zStart - h) * b) / h));
    const a = (angleDeg * Math.PI) / 180;
    const n = leftNormal(r.dir);
    const dir = add(mul(n, Math.cos(a)), mul(r.dir, Math.sin(a)));
    return {
      run: r.index,
      at: add(r.start, mul(r.dir, u)),
      dir,
      half: width / 2 / Math.max(0.2, Math.cos(a)),
    };
  }
  return null;
}

/** Rozdělí úsečku čarou řezu na část před (pod) a za (nad). */
function splitSeg(p: Vec2, q: Vec2, br: BreakLine, runDir: Vec2): [Vec2[] | null, Vec2[] | null] {
  // Strana: znaménko vzdálenosti od čáry řezu, „před“ = proti směru výstupu.
  const side = (x: Vec2) => cross(br.dir, sub(x, br.at)) * Math.sign(cross(br.dir, runDir));
  const sp = side(p);
  const sq = side(q);
  if (sp <= 0 && sq <= 0) return [[p, q], null];
  if (sp >= 0 && sq >= 0) return [null, [p, q]];
  const t = sp / (sp - sq);
  const x = add(p, mul(sub(q, p), t));
  return sp < 0
    ? [
        [p, x],
        [x, q],
      ]
    : [
        [x, q],
        [p, x],
      ];
}

/** Čáry ramene (boky a hrany stupňů). */
function runSegs(r: StairRun, b: number, width: number): [Vec2, Vec2, string][] {
  const n = mul(leftNormal(r.dir), width / 2);
  const end = runEnd(r, b);
  const out: [Vec2, Vec2, string][] = [
    [sub(r.start, n), sub(end, n), 'bok ramene'],
    [add(r.start, n), add(end, n), 'bok ramene'],
  ];
  for (let k = 0; k <= r.treads; k++) {
    const c = add(r.start, mul(r.dir, k * b));
    out.push([sub(c, n), add(c, n), 'hrana stupně']);
  }
  return out;
}

/** Výstupní čára: osa ramen přes podesty (lomy osy) od první do poslední podstupnice. */
export function walkline(g: StairGeometry): { points: Vec2[]; run: number }[] {
  const b = g.steps.tread;
  const out: { points: Vec2[]; run: number }[] = [];
  g.layout.runs.forEach((r, i) => {
    const prev = g.layout.runs[i - 1];
    if (prev) {
      const corners = g.center.slice(prev.segment + 1, r.segment + 1);
      out.push({ points: [runEnd(prev, b), ...corners, r.start], run: i - 0.5 });
    }
    out.push({ points: [r.start, runEnd(r, b)], run: i });
  });
  return out;
}

/** Všechny čáry půdorysu rozdělené na část pod a nad rovinou řezu (bez řezu = vše pod). */
export function planLines(g: StairGeometry, width: number, br: BreakLine | null): PlanLine[] {
  const b = g.steps.tread;
  const partOf = (run: number): Part | 'split' =>
    !br || run < br.run ? 'below' : run > br.run ? 'above' : 'split';
  const out: PlanLine[] = [];
  const push = (p: Vec2, q: Vec2, run: number, role: string, dir: Vec2) => {
    const part = partOf(run);
    if (part !== 'split' || !br)
      return out.push({ points: [p, q], part: part === 'split' ? 'below' : part, role });
    const [lo, hi] = splitSeg(p, q, br, dir);
    if (lo) out.push({ points: lo, part: 'below', role });
    if (hi) out.push({ points: hi, part: 'above', role });
    return out.length;
  };
  for (const r of g.layout.runs)
    for (const [p, q, role] of runSegs(r, b, width)) push(p, q, r.index, role, r.dir);
  const cutZ = br ? (g.layout.runs[br.run]?.zStart ?? 0) : Infinity;
  for (const l of g.layout.landings)
    out.push({
      points: [...l.outline, l.outline[0] as Vec2],
      part: l.z <= cutZ ? 'below' : 'above',
      role: 'podesta',
    });
  for (const w of walkline(g)) {
    const segs = w.points.slice(1).map((q, i) => [w.points[i] as Vec2, q] as const);
    for (const [p, q] of segs) {
      const run = Math.ceil(w.run);
      const dir = dot(sub(q, p), sub(q, p)) > 0 ? sub(q, p) : { x: 1, y: 0 };
      if (Number.isInteger(w.run)) push(p, q, run, 'výstupní čára', dir);
      else
        out.push({
          points: [p, q],
          part: partOf(run - 1) === 'below' ? 'below' : 'above',
          role: 'výstupní čára',
        });
    }
  }
  return out;
}
