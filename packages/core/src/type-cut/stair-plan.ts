// Typ schodiště v půdorysu pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.6, Kresba v půdorysu): čáry stupňů,
// konstrukce, zlom a výstupní čára z týchž funkcí jako výkres (stair/draw.ts), jen bez per a stylu pohledu.
import type { Vec2 } from '../geometry/index.ts';
import { planBreak } from '../stair/draw.ts';
import { planLines, runWalk, type Part } from '../stair/plan-lines.ts';
import { breakMarks, walkMarks } from '../stair/plan-marks.ts';
import { structureLines } from '../stair/plan-structure.ts';
import { breakMarkOf, stairSymbolOf, type WalkMark } from '../stair/symbol.ts';
import { plainGraphics } from '../style/items/plain.ts';
import { BASE_GRAPHICS } from '../style/presets/defaults.ts';
import type { StairSample } from './stair.ts';

export interface StairPlanStroke {
  readonly points: readonly Vec2[];
  readonly part: Part;
  /** Zakrytá konstrukce pod stupni. */
  readonly hidden?: boolean;
}

export interface StairTypePlan {
  readonly steps: readonly StairPlanStroke[];
  readonly structure: readonly StairPlanStroke[];
  readonly walk: readonly (readonly Vec2[])[];
  readonly breaks: readonly (readonly Vec2[])[];
  /** Zlom: bod na ose ramene a směr čáry; null = celé schodiště pod řezem nebo „celé plně“. */
  readonly at: { readonly point: Vec2; readonly dir: Vec2 } | null;
}

const WALK = 'výstupní čára';
/** Měřítko značek (mm papíru → mm modelu). */
const SCALE = 50;
const STROKE = { color: '', width: 0 } as never;
/** Tovární značka podle ČSN (editor kreslí svými čarami, pera položek nebere). */
const SYMBOL = stairSymbolOf(plainGraphics(BASE_GRAPHICS, 'fine'));

/** Půdorys vzoru s rovinou řezu `viewCut` (mm nad podlahou), pokud ji typ nemá vlastní. */
export function stairTypePlan({ g, stair }: StairSample, viewCut: number): StairTypePlan {
  const { plan } = g.type;
  const walkMark = SYMBOL.walk as WalkMark;
  const brk = breakMarkOf(SYMBOL.breakLine, plan.cutLine);
  const { br, cutZ } = planBreak(stair, g, { cutZ: g.bottom + viewCut }, SYMBOL.upper);
  const shown = (p: Part) => !br || plan.show === 'both' || plan.show === 'all' || plan.show === p;
  const lines = planLines(g, br, walkMark.overLanding).filter((l) => shown(l.part));
  const walk = plan.walkline ? lines.filter((l) => l.role === WALK) : [];
  const starts = g.layout.runs.map((r) => runWalk(r)[0] ?? r.start);
  const marks = walkMarks(
    walk,
    starts,
    walkMark,
    () => STROKE,
    SCALE,
    (role) => ({ elementId: '', role }),
  );
  return {
    steps: lines.filter((l) => l.role !== WALK).map(({ points, part }) => ({ points, part })),
    structure: structureLines(g, br ? cutZ : null)
      .filter((l) => shown(l.part) && l.form !== 'axis')
      .map(({ points, part, hidden }) => ({ points, part, hidden })),
    walk: [
      ...walk.map((l) => l.points),
      ...marks.flatMap((p) =>
        p.kind === 'line' ? [p.closed ? [...p.points, p.points[0] as Vec2] : p.points] : [],
      ),
    ],
    breaks: br && brk ? breakMarks(br, brk, SCALE) : [],
    at: br && { point: br.at, dir: br.dir },
  };
}
