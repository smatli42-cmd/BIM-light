// Kótované strany podhledu v pohledu na strop (P6): okraj místnosti, desky podhledu, pás po obvodu a každá úroveň mají
// čtyři strany opsaného obdélníku ve směru místnosti. Kóta tak platí i pro kruh nebo pokoj do L a jde za podhledem.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boxOf, type LevelBox } from './level-box.ts';
import { solvedCeiling, type CeilingSolved } from './solve.ts';
import { ringPoints } from './ring.ts';
import { turned, turnOf } from './turn.ts';
import { BASE_LEVEL } from './types.ts';

/** Celý půdorys podhledu i s kaslíky u stěn; `base` = desky bez nich, jinak id úrovně. */
export const WHOLE_PART = 'room';
/** Strany: vlevo, vpravo, dole, nahoře (ve směru místnosti). */
export const CEILING_SIDES = 4;

export interface CeilingFrame {
  readonly toLocal: (p: Vec2) => Vec2;
  readonly toModel: (p: Vec2) => Vec2;
  /** Obdélník celého podhledu. */
  readonly whole: LevelBox;
}

const frames = new WeakMap<CeilingSolved, CeilingFrame>();

export function ceilingFrame(s: CeilingSolved): CeilingFrame {
  const hit = frames.get(s);
  if (hit) return hit;
  const a = turnOf(s.plan);
  const toLocal = turned(-a);
  const f = { toLocal, toModel: turned(a), whole: boxOf(s.plan.flatMap((p) => p.outer).map(toLocal)) };
  frames.set(s, f);
  return f;
}

/** Obdélník části podhledu v jeho směru; pás má vnitřní okraj. Null = část v podhledu není. */
export function ceilingPartBox(s: CeilingSolved, part: string): LevelBox | null {
  const f = ceilingFrame(s);
  if (part === WHOLE_PART) return s.plan.length ? f.whole : null;
  if (part === BASE_LEVEL)
    return s.boards.length ? boxOf(s.boards.flatMap((p) => p.outer).map(f.toLocal)) : null;
  const l = s.ceiling.levels?.find((x) => x.id === part);
  if (!l) return null;
  if (l.shape.kind === 'band') {
    const b = ceilingPartBox(s, BASE_LEVEL);
    const w = l.shape.width;
    return b && { x0: b.x0 + w, y0: b.y0 + w, x1: b.x1 - w, y1: b.y1 - w };
  }
  const own = boxOf(ringPoints(l.shape).map(f.toLocal));
  const w = f.whole;
  // Tvar za okrajem podhledu se ořízne, kóta měří viditelný kus.
  const cut = {
    x0: Math.max(own.x0, w.x0),
    y0: Math.max(own.y0, w.y0),
    x1: Math.min(own.x1, w.x1),
    y1: Math.min(own.y1, w.y1),
  };
  return cut.x1 - cut.x0 > 1 && cut.y1 - cut.y0 > 1 ? cut : null;
}

/** Souřadnice strany ve směru místnosti: 0 a 1 po šířce, 2 a 3 po hloubce. */
export const sideAt = (b: LevelBox, side: number): number => [b.x0, b.x1, b.y0, b.y1][side] as number;

/** Strana jako úsečka přes celý podhled: odkazová čára kóty tak začíná až u jeho okraje. */
export function ceilingDimEdge(
  m: Model,
  ceilingId: Id,
  part: string | undefined,
  side: number,
): { start: Vec2; end: Vec2 } | null {
  const s = solvedCeiling(m, ceilingId);
  const b = s && ceilingPartBox(s, part ?? WHOLE_PART);
  if (!s || !b || side < 0 || side >= CEILING_SIDES) return null;
  const { toModel, whole: w } = ceilingFrame(s);
  const v = sideAt(b, side);
  return side < 2
    ? { start: toModel({ x: v, y: w.y0 }), end: toModel({ x: v, y: w.y1 }) }
    : { start: toModel({ x: w.x0, y: v }), end: toModel({ x: w.x1, y: v }) };
}
