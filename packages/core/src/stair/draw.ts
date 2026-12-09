// Kresba schodiště v půdorysu (ČSN 01 3420, katalog-schodiste 22–25, navrh-schodiste-2 část 5.1, 5.2).
// Podlaží nástupu: část pod rovinou řezu plně, nad ní čarou „nad řezem“ (položka stair.above), zlom,
// výstupní čára s kroužkem a šipkou, popis n × h × b a čísla stupňů podle značky ve stylu pohledu (StairSymbol).
// Podlaží nad: celé schodiště plně (je pod podlahou), bez popisu (E10); volba stylu „jen od zlomu výš“ (E12)
// kreslí jen část nad zlomem podlaží nástupu, plně, se zlomem. Ruční úprava zlomu a popisu (E11) v planMark
// schodiště (stair/plan-mark.ts). Podrobnost: hrubá = čáry a značky
// výstupní čáry; střední a jemná + popis a čísla. Pero, barva a typ čáry z funkce grafiky (základ 11).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { Detail, PaperSizes } from '../style/types.ts';
import type { StairGeometry } from './geometry.ts';
import { planLabels } from './plan-labels.ts';
import { breakLine, planLines, runWalk, type Part } from './plan-lines.ts';
import { breakMarks, coveredStarts, walkMarks } from './plan-marks.ts';
import { structureLines } from './plan-structure.ts';
import { markCutZ, type StairPlanMark } from './plan-mark.ts';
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
  /** Ruční úprava zlomu a popisu (E11). */
  readonly mark?: StairPlanMark;
  /** Podlaží nad: výška roviny řezu pohledu přenesená na podlaží nástupu (volba „jen od zlomu výš“, E12). */
  readonly upperCutZ?: number;
}

/** Zlom schodiště v kontextu kresby (podlaží nástupu, nebo nad s volbou „jen od zlomu výš“), nebo null. */
export function planBreak(
  s: Stair,
  g: StairGeometry,
  ctx: Omit<StairPlanContext, 'symbol'> & { symbol: StairSymbol },
) {
  const plan = g.type.plan;
  const upper = ctx.cutZ === null && ctx.symbol.upper === 'fromBreak' && ctx.upperCutZ !== undefined;
  if ((ctx.cutZ === null && !upper) || plan.show === 'all') return { br: null, upper: false, cutZ: ctx.cutZ };
  const marked = ctx.mark?.breakStep !== undefined ? markCutZ(g, ctx.mark.breakStep) : null;
  const viewZ = ctx.cutZ ?? (ctx.upperCutZ as number);
  const cutZ = marked ?? (plan.cutAbove !== null ? g.bottom + plan.cutAbove : viewZ);
  const br = breakLine(g, cutZ, s.width, ctx.mark?.breakAngle ?? plan.cutAngle);
  return { br, upper: upper && !!br, cutZ };
}

/** Primitiva schodiště v půdorysu. */
export function drawStairPlan(
  s: Stair,
  g: StairGeometry,
  context: Omit<StairPlanContext, 'symbol'> & { symbol?: StairSymbol },
  gx: ElementGraphics,
): Primitive[] {
  const eff = gx.effect;
  if (!eff.visible) return [];
  const ctx: StairPlanContext = { ...context, symbol: context.symbol ?? DEFAULT_STAIR_SYMBOL };
  const plan = g.type.plan;
  const k = ctx.scale;
  // Čáry z položek kresby (významy „Schodiště a zábradlí…“); skrytá položka = čáry se nekreslí.
  const [solid, above, hidden] = [
    gx.item('stair.lines')?.stroke,
    gx.item('stair.above')?.stroke,
    gx.item('stair.hidden')?.stroke,
  ];
  const { br, upper, cutZ } = planBreak(s, g, ctx);
  // Podlaží nad „jen od zlomu výš“: část nad zlomem plně (je pod podlahou), část pod zlomem se nekreslí.
  const stroke = (p: Part): Stroke | undefined => (p === 'below' || upper ? solid : above);
  // Část se kreslí, jen když je zapnutá její položka (pod rovinou řezu / nad ní).
  const shown = (part: Part) =>
    !!stroke(part) &&
    (!br ||
      (upper
        ? part === 'above'
        : plan.show === 'both' || (plan.show === 'below' ? part === 'below' : part === 'above')));
  const src = (role: string) => ({ elementId: s.id, role });
  const out: Primitive[] = [];
  const lines = planLines(g, br, ctx.symbol.walkOverLanding).filter(
    (l) => shown(l.part) && (plan.walkline || l.role !== 'výstupní čára'),
  );
  const push = (points: readonly Vec2[], st: Stroke | undefined, role: string) => {
    if (st) out.push({ kind: 'line', points: [...points], closed: false, stroke: st, source: src(role) });
  };
  for (const l of lines) push(l.points, stroke(l.part), l.role);
  for (const l of structureLines(g, br ? cutZ : null)) {
    if (!shown(l.part)) continue;
    if (l.levels ? !l.levels.includes(ctx.detail) : l.hidden && ctx.detail === 'coarse') continue;
    push(l.points, l.part === 'above' && !upper ? above : l.hidden ? hidden : solid, l.role);
  }
  if (br && solid) {
    // Typ schodiště může zlom určit sám (Ardit „Čára řezu“); „podle stylu“ = značka ve stylu pohledu.
    const kind = plan.cutLine === 'default' ? ctx.symbol.breakLine : plan.cutLine;
    for (const pts of breakMarks(br, kind, k)) push(pts, solid, 'čára řezu');
  }
  if (plan.walkline) {
    const walk = lines.filter((l) => l.role === 'výstupní čára');
    const starts = g.layout.runs.map((r) => runWalk(r)[0] ?? r.start);
    // Půlkroužek jen v podlaží výstupu (schodiště vede do zobrazovaného podlaží, ČSN 01 3420).
    const covered = ctx.cutZ === null ? coveredStarts(g.layout, starts) : [];
    // `walk` jsou jen zobrazené části, jejich čára tedy existuje.
    out.push(...walkMarks(walk, starts, ctx.symbol, (p) => stroke(p) as Stroke, k, src, covered));
  }
  if (ctx.detail !== 'coarse') out.push(...planLabels(g, ctx, eff, src));
  return out;
}
