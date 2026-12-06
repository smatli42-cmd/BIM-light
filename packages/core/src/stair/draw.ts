// Kresba schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–25, Ardit „Zobrazení v půdorysu“).
// Podlaží nástupu: část pod rovinou řezu plně, nad ní dvojčerchovaně (aboveStroke), šikmá čára řezu (dvojitá /
// jednoduchá / bez), výstupní čára s kroužkem na první podstupnici a šipkou na výstupu. Podlaží nad: celé
// schodiště plně (je pod podlahou). Podrobnost: hrubá = čáry; střední + popis „n × h/b“; jemná + čísla stupňů.
// Pero, barva a typ čáry z funkce grafiky (základ 11); značky a texty v mm papíru (základ 29).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, angleOf, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { LINE_USE, aboveStroke } from '../line-type/uses.ts';
import type { Detail, PaperSizes, ResolvedEffect } from '../style/types.ts';
import { stepsLabel } from './calc.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairTread } from './layout.ts';
import { polygonCentroid } from './polyline.ts';
import { breakLine, planLines, walkline, type BreakLine, type Part } from './plan-lines.ts';
import { structureLines } from './plan-structure.ts';
import type { Stair } from './types.ts';

export interface StairPlanContext {
  /** Rovina řezu nad ±0 (mm); null = podlaží nad (celé schodiště plně). */
  readonly cutZ: number | null;
  readonly scale: number;
  readonly detail: Detail;
  readonly sizes: PaperSizes;
}

const CIRCLE = 1; // poloměr kroužku výstupní čáry (mm papíru)
const ARROW = 3; // délka šipky (mm papíru)
const GAP = 1; // mezera dvojité čáry řezu (mm papíru)

/** Čitelný úhel textu (zdola nebo zprava). */
const readable = (a: number) => (a > Math.PI / 2 + 1e-6 || a <= -Math.PI / 2 + 1e-6 ? a + Math.PI : a);

function circle(c: Vec2, r: number): Vec2[] {
  return Array.from({ length: 17 }, (_, i) => {
    const t = (i / 16) * 2 * Math.PI;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });
}

function arrow(tip: Vec2, from: Vec2, len: number): Vec2[][] {
  const d = norm(sub(tip, from));
  const side = (s: number) => {
    const a = angleOf(d) + Math.PI + s * 0.35;
    return { x: tip.x + len * Math.cos(a), y: tip.y + len * Math.sin(a) };
  };
  return [[side(1), tip, side(-1)]];
}

/** Čára řezu: dvojitá (ČSN, výchozí) / jednoduchá / žádná, přes celou šířku ramene. */
function breakMarks(br: BreakLine, kind: string, gap: number): Vec2[][] {
  const perp = { x: -br.dir.y, y: br.dir.x };
  const one = (o: number) => {
    const c = add(br.at, mul(perp, o));
    return [add(c, mul(br.dir, -br.half)), add(c, mul(br.dir, br.half))];
  };
  if (kind === 'none') return [];
  if (kind === 'single') return [one(0)];
  return [one(-gap / 2), one(gap / 2)];
}

/** Primitiva schodiště v půdorysu. */
export function drawStairPlan(
  s: Stair,
  g: StairGeometry,
  ctx: StairPlanContext,
  eff: ResolvedEffect,
): Primitive[] {
  if (!eff.visible) return [];
  const plan = g.type.plan;
  const k = ctx.scale;
  const solid: Stroke = { pen: eff.projectionPen, color: eff.lineColor, lineType: eff.lineType };
  const dashed: Stroke = aboveStroke({ color: eff.lineColor });
  const whole = ctx.cutZ === null || plan.show === 'all';
  const cutZ = ctx.cutZ === null ? null : plan.cutAbove !== null ? g.bottom + plan.cutAbove : ctx.cutZ;
  const br = whole || cutZ === null ? null : breakLine(g, cutZ, s.width, plan.cutAngle);
  const shown = (part: Part) =>
    !br || plan.show === 'both' || (plan.show === 'below' ? part === 'below' : part === 'above');
  const src = (role: string) => ({ elementId: s.id, role });
  const out: Primitive[] = [];
  const lines = planLines(g, s.width, br).filter((l) => plan.walkline || l.role !== 'výstupní čára');
  for (const l of lines)
    if (shown(l.part))
      out.push({
        kind: 'line',
        points: l.points,
        closed: false,
        stroke: l.part === 'below' ? solid : dashed,
        source: src(l.role),
      });
  for (const l of structureLines(g, s.width, br ? cutZ : null)) {
    if (!shown(l.part) || (l.hidden && ctx.detail === 'coarse')) continue;
    const stroke = l.part === 'above' ? dashed : l.hidden ? { ...solid, lineType: LINE_USE.hidden } : solid;
    out.push({ kind: 'line', points: l.points, closed: false, stroke, source: src(l.role) });
  }
  if (br) {
    const kind = plan.cutLine === 'default' ? 'double' : plan.cutLine;
    for (const pts of breakMarks(br, kind, GAP * k))
      out.push({ kind: 'line', points: pts, closed: false, stroke: solid, source: src('čára řezu') });
  }
  if (plan.walkline) out.push(...walkMarks(s, g, lines, shown, solid, k));
  if (ctx.detail !== 'coarse') out.push(...labels(s, g, ctx, eff, src));
  return out;
}

/** Kroužek na první podstupnici a šipka na posledním viditelném bodě výstupní čáry. */
function walkMarks(
  s: Stair,
  g: StairGeometry,
  lines: ReturnType<typeof planLines>,
  shown: (p: Part) => boolean,
  stroke: Stroke,
  k: number,
): Primitive[] {
  const walk = lines.filter((l) => l.role === 'výstupní čára' && shown(l.part));
  const first = walkline(g)[0]?.points[0];
  const last = walk[walk.length - 1];
  const out: Primitive[] = [];
  const src = (role: string) => ({ elementId: s.id, role });
  if (first)
    out.push({
      kind: 'line',
      points: circle(first, CIRCLE * k),
      closed: true,
      stroke,
      source: src('kroužek výstupní čáry'),
    });
  if (last) {
    const [p, q] = [last.points[last.points.length - 2] as Vec2, last.points[last.points.length - 1] as Vec2];
    for (const pts of arrow(q, p, ARROW * k))
      out.push({ kind: 'line', points: pts, closed: false, stroke, source: src('šipka výstupní čáry') });
  }
  return out;
}

/** Popis „n × h/b“ u prvního ramene, v jemné podrobnosti čísla stupňů. */
function labels(
  s: Stair,
  g: StairGeometry,
  ctx: StairPlanContext,
  eff: ResolvedEffect,
  src: (role: string) => { elementId: string; role: string },
): Primitive[] {
  const r = g.layout.runs[0];
  if (!r) return [];
  const n = { x: -r.dir.y, y: r.dir.x };
  const angle = readable(angleOf(r.dir));
  const h = ctx.sizes.labelText;
  // Rameno se zabíhavými stupni: popis u první přímé části (do začátku oblouku výstupní čáry).
  const firstLeg = r.winders ? dist(r.walk[0] as Vec2, r.walk[1] as Vec2) : Infinity;
  const mid = add(r.start, mul(r.dir, Math.min(r.treads * g.steps.tread, firstLeg) / 2));
  const out: Primitive[] = [
    {
      kind: 'text',
      // Vedle ramene (vpravo ve směru výstupu), aby popis nekřížil hrany stupňů.
      at: add(mid, mul(n, -(s.width / 2 + h * ctx.scale))),
      text: stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread),
      heightMm: h,
      angle,
      color: eff.lineColor,
      source: src('popis schodiště'),
    },
  ];
  if (ctx.detail === 'fine')
    for (const t of g.layout.treads) {
      const run = g.layout.runs[t.run] ?? r;
      if (run.winders) {
        out.push(winderNumber(t, h, eff, src));
        continue;
      }
      const [a, b, c, d] = t.outline as [Vec2, Vec2, Vec2, Vec2];
      const center = mul(add(add(a, b), add(c, d)), 0.25);
      out.push({
        kind: 'text',
        at: add(center, mul({ x: -run.dir.y, y: run.dir.x }, -s.width / 4)),
        text: String(t.number),
        heightMm: h * 0.8,
        angle: readable(angleOf(run.dir)),
        color: eff.lineColor,
        source: src('číslo stupně'),
      });
    }
  return out;
}

/** Číslo kosého stupně v těžišti nášlapu, natočené podle směru výstupu (kolmo k přední hraně). */
function winderNumber(
  t: StairTread,
  h: number,
  eff: ResolvedEffect,
  src: (role: string) => { elementId: string; role: string },
): Primitive {
  const o = t.outline;
  const front = norm(sub(o[0] as Vec2, o[o.length - 1] as Vec2));
  return {
    kind: 'text',
    at: polygonCentroid(o),
    text: String(t.number),
    heightMm: h * 0.8,
    angle: readable(angleOf(leftNormal(front))),
    color: eff.lineColor,
    source: src('číslo stupně'),
  };
}
