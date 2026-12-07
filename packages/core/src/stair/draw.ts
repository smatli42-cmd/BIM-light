// Kresba schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–25, navrh-schodiste-2 část 5.1, 5.2).
// Podlaží nástupu: část pod rovinou řezu plně, nad ní čarou „nad řezem“ (aboveStroke, LINE_USE.above), zlom,
// výstupní čára s kroužkem a šipkou, popis n × h × b a čísla stupňů podle značky ve stylu pohledu (StairSymbol).
// Podlaží nad: celé schodiště plně (je pod podlahou), bez popisu (E10). Podrobnost: hrubá = čáry a značky
// výstupní čáry; střední a jemná + popis a čísla. Pero, barva a typ čáry z funkce grafiky (základ 11).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { LINE_USE, aboveStroke } from '../line-type/uses.ts';
import type { Detail, PaperSizes, ResolvedEffect } from '../style/types.ts';
import type { StairGeometry } from './geometry.ts';
import { planLabels } from './plan-labels.ts';
import { breakLine, planLines, runWalk, type Part } from './plan-lines.ts';
import { breakMarks, coveredStarts, walkMarks } from './plan-marks.ts';
import { structureLines } from './plan-structure.ts';
import { DEFAULT_STAIR_SYMBOL, type StairSymbol } from './symbol.ts';
import type { Stair } from './types.ts';

export interface StairPlanContext {
  /** Rovina řezu nad ±0 (mm); null = podlaží nad (celé schodiště plně). */
  readonly cutZ: number | null;
  readonly scale: number;
  readonly detail: Detail;
  readonly sizes: PaperSizes;
  /** Značka schodiště ze stylu pohledu (stairSymbolOf); chybí = výchozí podle ČSN. */
  readonly symbol: StairSymbol;
  /** Výšek schodišť pod tímto (průběžné číslování přes podlaží, stairNumberOffset); chybí = 0. */
  readonly numberOffset?: number;
}

/** Primitiva schodiště v půdorysu. */
export function drawStairPlan(
  s: Stair,
  g: StairGeometry,
  context: Omit<StairPlanContext, 'symbol'> & { symbol?: StairSymbol },
  eff: ResolvedEffect,
): Primitive[] {
  if (!eff.visible) return [];
  const ctx: StairPlanContext = { ...context, symbol: context.symbol ?? DEFAULT_STAIR_SYMBOL };
  const plan = g.type.plan;
  const k = ctx.scale;
  const solid: Stroke = { pen: eff.projectionPen, color: eff.lineColor, lineType: eff.lineType };
  const dashed: Stroke = aboveStroke({ color: eff.lineColor });
  const stroke = (p: Part) => (p === 'below' ? solid : dashed);
  const whole = ctx.cutZ === null || plan.show === 'all';
  const cutZ = ctx.cutZ === null ? null : plan.cutAbove !== null ? g.bottom + plan.cutAbove : ctx.cutZ;
  const br = whole || cutZ === null ? null : breakLine(g, cutZ, s.width, plan.cutAngle);
  const shown = (part: Part) =>
    !br || plan.show === 'both' || (plan.show === 'below' ? part === 'below' : part === 'above');
  const src = (role: string) => ({ elementId: s.id, role });
  const out: Primitive[] = [];
  const lines = planLines(g, br, ctx.symbol.walkOverLanding).filter(
    (l) => shown(l.part) && (plan.walkline || l.role !== 'výstupní čára'),
  );
  for (const l of lines)
    out.push({ kind: 'line', points: l.points, closed: false, stroke: stroke(l.part), source: src(l.role) });
  for (const l of structureLines(g, br ? cutZ : null)) {
    if (!shown(l.part)) continue;
    if (l.levels ? !l.levels.includes(ctx.detail) : l.hidden && ctx.detail === 'coarse') continue;
    const st = l.part === 'above' ? dashed : l.hidden ? { ...solid, lineType: LINE_USE.hidden } : solid;
    out.push({ kind: 'line', points: l.points, closed: false, stroke: st, source: src(l.role) });
  }
  if (br) {
    // Typ schodiště může zlom určit sám (Ardit „Čára řezu“); „podle stylu“ = značka ve stylu pohledu.
    const kind = plan.cutLine === 'default' ? ctx.symbol.breakLine : plan.cutLine;
    for (const pts of breakMarks(br, kind, k))
      out.push({ kind: 'line', points: pts, closed: false, stroke: solid, source: src('čára řezu') });
  }
  if (plan.walkline) {
    const walk = lines.filter((l) => l.role === 'výstupní čára');
    const starts = g.layout.runs.map((r) => runWalk(r)[0] ?? r.start);
    // Půlkroužek jen v podlaží výstupu (schodiště vede do zobrazovaného podlaží, ČSN 01 3420).
    const covered = ctx.cutZ === null ? coveredStarts(g.layout, starts) : [];
    out.push(...walkMarks(walk, starts, ctx.symbol, stroke, k, src, covered));
  }
  if (ctx.detail !== 'coarse') out.push(...planLabels(g, ctx, eff, src));
  return out;
}
