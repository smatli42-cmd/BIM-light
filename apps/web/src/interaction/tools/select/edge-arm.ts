// Tvar hrany z karty Přidat (maketa podhledů): dlaždice se „nabije“, klik na čáru mezi výškami nebo ke stěně tvar dá
// a otevře stránku hrany. Další klik na dlaždici nebo Esc to zruší. Zapisuje ceiling.setEdge a ceiling.setWallEdge.
import {
  ceilingRuns,
  insidePolys,
  isWallKind,
  runAt,
  runLine,
  runMiddle,
  solvedCeiling,
  toSegment,
  upperKey,
  type AnyEdgeKind,
  type CeilingSolved,
  type EdgeRun,
  type Id,
  type Vec2,
} from '@bim-light/core';
import { openEdge, setEdge } from '../../../session/ceiling-edge.ts';
import { drawingInFront } from '../../../session/ceiling-view.ts';
import type { EdgePick } from '../../../session/selection.ts';
import type { Session } from '../../../session/session.ts';
import type { Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { REACH } from './edge-ops.ts';
import { SelectTool } from './select-tool.ts';

/** Jak daleko od podhledu ještě klik na stěnu patří k ní (mm). */
const WALL_REACH = 600;

const between = (r: EdgeRun) => r.place === 'edge' && !r.wall;
const away = (r: EdgeRun, p: Vec2) => Math.min(...r.edges.map((e) => toSegment(p, [e.a, e.b])));

/** Nejbližší stěna k bodu v podhledu nebo kousek za jeho okrajem. */
function wallAt(s: Session, solved: CeilingSolved, p: Vec2): EdgeRun | null {
  const [best] = ceilingRuns(s.model, solved)
    .filter((r) => r.wall)
    .map((r) => ({ r, d: away(r, p) }))
    .sort((a, b) => a.d - b.d);
  return best && (insidePolys(p, solved.plan) || best.d <= WALL_REACH) ? best.r : null;
}

function pickOf(ceilingId: Id, r: EdgeRun): EdgePick {
  if (r.wall) return { ceilingId, kind: 'wall', wallId: r.wall.wallId, side: r.wall.side, all: false };
  return {
    ...{ ceilingId, kind: 'edge', a: r.levelId, b: upperKey(ceilingId, r.upper) },
    ...{ at: runMiddle(r), one: false },
  };
}

export class EdgeArmMode implements Mode {
  active = true;
  private over: EdgeRun | null = null;

  constructor(
    private readonly s: Session,
    private readonly ceilingId: Id,
    readonly kind: AnyEdgeKind,
  ) {}

  get hint() {
    return isWallKind(this.kind)
      ? 'Klikněte ke stěně. Esc zruší.'
      : 'Klikněte na hranu mezi dvěma výškami. Esc zruší.';
  }

  move(p: PointerInfo) {
    this.over = null;
    const solved = solvedCeiling(this.s.model, this.ceilingId);
    if (!solved) return;
    if (isWallKind(this.kind)) this.over = wallAt(this.s, solved, p.world);
    else {
      const run = runAt(this.s.model, solved, p.world, this.s.viewport.px(REACH));
      this.over = run && between(run) ? run : null;
    }
  }

  down(p: PointerInfo): boolean {
    if (p.button !== 0) {
      this.escape();
      return true;
    }
    this.move(p);
    if (!this.over)
      this.s.toast(
        isWallKind(this.kind)
          ? 'Tady stěna místnosti není. Klikněte do podhledu blíž ke stěně.'
          : 'Tady hrana mezi výškami není. Klikněte na čáru, kde se mění výška.',
        'bad',
      );
    else {
      const pick = pickOf(this.ceilingId, this.over);
      if (setEdge(this.s, pick, this.kind)) {
        this.active = false;
        openEdge(this.s, pick);
      }
    }
    return true;
  }

  up() {
    // Tvar dal už stisk.
  }

  escape() {
    this.active = false;
  }

  /** Úsek pod kurzorem, na který by tvar přišel. */
  overlay = (): Overlay => ({ strong: this.over ? [runLine(this.over)] : [] });
}

/** Nabitý tvar; null = žádný. */
export function armedEdge(s: Session): AnyEdgeKind | null {
  const mode = s.tool instanceof SelectTool ? s.tool.running : null;
  return mode instanceof EdgeArmMode ? mode.kind : null;
}

/** Klik na dlaždici tvaru v kartě Přidat. */
export function pickEdgeTile(s: Session, ceilingId: Id, kind: AnyEdgeKind) {
  const { tool } = s;
  const solved = solvedCeiling(s.model, ceilingId);
  if (!(tool instanceof SelectTool) || !solved) return;
  if (!isWallKind(kind) && !ceilingRuns(s.model, solved).some(between))
    return s.toast('Podhled má jednu výšku. Nejdřív přidejte úroveň, hrana vznikne sama.');
  const again = armedEdge(s) === kind;
  drawingInFront(s);
  tool.setMode(again ? null : new EdgeArmMode(s, ceilingId, kind));
  s.changed();
}
