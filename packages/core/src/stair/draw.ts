// Kresba schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–25, navrh-schodiste-2 část 5.1, 5.2).
// Podlaží nástupu: část pod rovinou řezu plně, nad ní čarou „nad řezem“ (položka stair.above), zlom,
// výstupní čára s kroužkem a šipkou, popis n × h × b a čísla stupňů podle položek značky (stair/symbol.ts).
// Podlaží nad: celé schodiště plně (je pod podlahou), bez popisu (E10); volba „jen od zlomu výš“ (E12)
// kreslí jen část nad zlomem podlaží nástupu, plně, se zlomem. Ruční úprava zlomu a popisu (E11) v planMark
// schodiště (stair/plan-mark.ts). Co se při které podrobnosti kreslí a jakou čarou, říká katalog položek
// (stair/draw-items.ts) přes funkci grafiky (základ 11).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PaperSizes } from '../style/types.ts';
import type { StairGeometry } from './geometry.ts';
import { planLabels } from './plan-labels.ts';
import { breakLine, planLines, runWalk, type Part, type PlanLine } from './plan-lines.ts';
import { breakMarks, coveredStarts, walkMarks } from './plan-marks.ts';
import { structureLines, type StructureLine } from './plan-structure.ts';
import { markCutZ, type StairPlanMark } from './plan-mark.ts';
import { breakMarkOf, stairSymbolOf, type StairSymbol } from './symbol.ts';
import type { Stair } from './types.ts';

export interface StairPlanContext {
  /** Rovina řezu nad ±0 (mm); null = podlaží nad (celé schodiště plně). */
  readonly cutZ: number | null;
  readonly scale: number;
  readonly sizes: PaperSizes;
  /** Výšek schodišť pod tímto (průběžné číslování přes podlaží, stairNumberOffset); chybí = 0. */
  readonly numberOffset?: number;
  /** Ruční úprava zlomu a popisu (E11). */
  readonly mark?: StairPlanMark;
  /** Podlaží nad: výška roviny řezu z pohledu podlaží nástupu (volba „jen od zlomu výš“, E12). */
  readonly upperCutZ?: number;
}

/** Zlom schodiště v kontextu kresby (podlaží nástupu, nebo nad s volbou „jen od zlomu výš“), nebo null. */
export function planBreak(
  s: Stair,
  g: StairGeometry,
  ctx: Pick<StairPlanContext, 'cutZ' | 'upperCutZ' | 'mark'>,
  extent: StairSymbol['upper'],
) {
  const plan = g.type.plan;
  const upper = ctx.cutZ === null && extent === 'fromBreak' && ctx.upperCutZ !== undefined;
  if ((ctx.cutZ === null && !upper) || plan.show === 'all') return { br: null, upper: false, cutZ: ctx.cutZ };
  const marked = ctx.mark?.breakStep !== undefined ? markCutZ(g, ctx.mark.breakStep) : null;
  const viewZ = ctx.cutZ ?? (ctx.upperCutZ as number);
  const cutZ = marked ?? (plan.cutAbove !== null ? g.bottom + plan.cutAbove : viewZ);
  const br = breakLine(g, cutZ, s.width, ctx.mark?.breakAngle ?? plan.cutAngle);
  return { br, upper: upper && !!br, cutZ };
}

const WALK = 'výstupní čára';

/** Čáry konstrukce (schodnice, přesah stupnic), které položky schodiště zapínají. */
function shownStructure(lines: readonly StructureLine[], gx: ElementGraphics): readonly StructureLine[] {
  const hidden = gx.item('stair.hidden');
  const nosing = gx.item('stair.nosing') !== null;
  return lines.filter((l) => {
    if (l.form === 'nosing') return nosing;
    return !l.hidden || (hidden !== null && (!l.form || l.form === hidden.options.form));
  });
}

/** Primitiva schodiště v půdorysu. */
export function drawStairPlan(
  s: Stair,
  g: StairGeometry,
  ctx: StairPlanContext,
  gx: ElementGraphics,
): Primitive[] {
  if (!gx.effect.visible) return [];
  const symbol = stairSymbolOf(gx);
  if (ctx.cutZ === null && !symbol.upper) return [];
  const plan = g.type.plan;
  const k = ctx.scale;
  // Čáry z položek kresby (významy „Schodiště a zábradlí…“); skrytá položka = čáry se nekreslí.
  const [solid, above, hidden] = [
    gx.item('stair.lines')?.stroke,
    gx.item('stair.above')?.stroke,
    gx.item('stair.hidden')?.stroke,
  ];
  const { br, upper, cutZ } = planBreak(s, g, ctx, symbol.upper);
  // Podlaží nad „jen od zlomu výš“: část nad zlomem plně (je pod podlahou), část pod zlomem se nekreslí.
  const plain = (p: Part) => p === 'below' || upper;
  const inPlan = (part: Part) =>
    !br || (upper ? part === 'above' : plan.show === 'both' || plan.show === part);
  const stroke = (p: Part): Stroke | undefined => (plain(p) ? solid : above);
  const walkStroke = (p: Part): Stroke | null | undefined =>
    plan.walkline ? (plain(p) ? symbol.walk?.stroke : symbol.walk?.above) : null;
  const lineStroke = (l: PlanLine) => (l.role === WALK ? walkStroke(l.part) : stroke(l.part));
  const src = (role: string) => ({ elementId: s.id, role });
  const out: Primitive[] = [];
  const push = (points: readonly Vec2[], st: Stroke | null | undefined, role: string) => {
    if (st) out.push({ kind: 'line', points: [...points], closed: false, stroke: st, source: src(role) });
  };
  const lines = planLines(g, br, symbol.walk?.overLanding ?? false).filter((l) => inPlan(l.part));
  for (const l of lines) push(l.points, lineStroke(l), l.role);
  for (const l of shownStructure(structureLines(g, br ? cutZ : null), gx)) {
    if (!inPlan(l.part)) continue;
    push(l.points, !plain(l.part) ? above : l.hidden ? hidden : solid, l.role);
  }
  const brk = breakMarkOf(symbol.breakLine, plan.cutLine);
  if (br && brk) for (const pts of breakMarks(br, brk, k)) push(pts, brk.stroke, 'čára řezu');
  if (symbol.walk) {
    const walk = lines.filter((l) => l.role === WALK && walkStroke(l.part));
    const starts = g.layout.runs.map((r) => runWalk(r)[0] ?? r.start);
    // Půlkroužek jen v podlaží výstupu (schodiště vede do zobrazovaného podlaží, ČSN 01 3420).
    const covered = ctx.cutZ === null ? coveredStarts(g.layout, starts) : [];
    // `walk` jsou jen zobrazené části, jejich čára tedy existuje.
    out.push(...walkMarks(walk, starts, symbol.walk, (p) => walkStroke(p) as Stroke, k, src, covered));
  }
  out.push(...planLabels(g, ctx, symbol, gx.effect, src));
  return out;
}
