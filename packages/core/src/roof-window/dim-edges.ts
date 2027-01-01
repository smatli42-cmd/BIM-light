// Kóty na rám střešního okna v půdorysu: průmět rámu, tedy čára, kterou půdorys kreslí (roof-window/plan.ts). Stavební
// otvor je o spáru větší a kótuje se dál zvlášť (`outline: 'slabOpening'`).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofWindowType } from './frame.ts';
import { roofWindowPlanFrame } from './plan.ts';

interface Edge {
  readonly start: Vec2;
  readonly end: Vec2;
}

/** Názvy hran 0–5 pro dotazy a hlášky. */
export const ROOF_WINDOW_EDGES = [
  'rám u okapu',
  'bok rámu vpravo',
  'rám u hřebene',
  'bok rámu vlevo',
  'osa okna po spádu',
  'osa okna napříč',
] as const;

const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Rohy rámu, nebo null (otvor není střešní okno s výplní, nebo chybí střecha). */
export function roofWindowDimPoints(model: Model, id: Id): readonly Vec2[] | null {
  const o = model.slabOpenings[id];
  return o && roofWindowType(model, o) ? roofWindowPlanFrame(model, o) : null;
}

/** Hrany 0–3 rámu (u okapu, vpravo, u hřebene, vlevo), 4 osa po spádu, 5 osa napříč. */
export function roofWindowDimEdges(model: Model, id: Id): readonly Edge[] {
  const p = roofWindowDimPoints(model, id);
  if (!p) return [];
  const [a, b, c, d] = p as [Vec2, Vec2, Vec2, Vec2];
  return [
    { start: a, end: b },
    { start: b, end: c },
    { start: c, end: d },
    { start: d, end: a },
    { start: mid(a, b), end: mid(c, d) },
    { start: mid(d, a), end: mid(b, c) },
  ];
}
