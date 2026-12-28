// Kóta na předmět (docs/navrh-zarizovaci-predmety.md, Z3): stálé hrany kusu v půdorysu – 0 a 1 boky, 2 záda, 3 čelo,
// 4 osa kusu kolmo ke stěně, 5 osa baterie na boční stěně sprchy, 6 a 7 osy mís dvojumyvadla, 8 osa vany dřezu s odkapem. Index se s mírami nemění, kóta jde s předmětem.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape, itemToPlan } from '../item/frame.ts';
import type { Model } from '../model/types.ts';
import { sinkAxis } from '../item/templates/kitchen-sink.ts';
import { isDouble, isDrainerSink, isShower } from './kind.ts';

export const ITEM_DIM_EDGES = 9;
/** Hrany podle jména. */
export const ITEM_EDGE = {
  left: 0,
  right: 1,
  back: 2,
  front: 3,
  axis: 4,
  sideTap: 5,
  leftBowl: 6,
  rightBowl: 7,
  sinkBowl: 8,
} as const;

type Edge = { readonly start: Vec2; readonly end: Vec2 };

/** Hrana předmětu v půdorysu, nebo null (předmět ani hrana není). */
export function itemDimEdge(m: Model, id: Id, edge: number): Edge | null {
  const it = m.items?.[id];
  const s = it && itemShape(m, it);
  if (!it || !s) return null;
  const [w, d] = [s.width, s.depth];
  const bowl = isDrainerSink(m, it) ? sinkAxis(it.params) : 0;
  const lines: (readonly [number, number, number, number] | null)[] = [
    [0, 0, 0, d],
    [w, 0, w, d],
    [0, 0, w, 0],
    [0, d, w, d],
    [w / 2, 0, w / 2, d],
    isShower(m, it) && it.params['tap'] !== 'Zadní' && it.params['tap'] !== 'Bez'
      ? [0, d / 2, w, d / 2]
      : null,
    ...[w / 4, (3 * w) / 4].map((x) => (isDouble(m, it) ? ([x, 0, x, d] as const) : null)),
    isDrainerSink(m, it) ? [bowl, 0, bowl, d] : null,
  ];
  const l = lines[edge];
  if (!l) return null;
  const f = itemFrame(m, it, w);
  return { start: itemToPlan(f, l[0], l[1]), end: itemToPlan(f, l[2], l[3]) };
}

export const itemDimEdges = (m: Model, id: Id): (Edge | null)[] =>
  Array.from({ length: ITEM_DIM_EDGES }, (_, i) => itemDimEdge(m, id, i));
