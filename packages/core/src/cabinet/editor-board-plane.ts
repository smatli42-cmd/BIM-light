// Rovina dílce v pohledu editoru skříně (standard-rucni-kresleni RK2, E4e): výřez dílce se kreslí, vkládá
// a táhne v pohledu, kde dílec leží v rovině výkresu – záda a čela na čele, bok v řezu, dno a police
// v půdorysu. Převod bod roviny dílce (u po délce, v po šířce od rohu dílce) ↔ souřadnice kresby pohledu.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Board, Cabinet, CabinetDimView } from './types.ts';
import { viewMap } from './user-dims.ts';

export interface BoardPlaneMap {
  readonly view: CabinetDimView;
  to(p: Vec2): Vec2;
  from(q: Vec2): Vec2;
}

/** Pohled, ve kterém dílec leží v rovině výkresu. */
export const boardPlaneView = (b: Board): CabinetDimView =>
  b.orientation === 'front' ? 'front' : b.orientation === 'side' ? 'section' : 'plan';

export function boardPlaneMap(m: Model, c: Cabinet, b: Board): BoardPlaneMap {
  const view = boardPlaneView(b);
  const map = viewMap(m, c, view);
  // Počátek dílce v lokálních osách pohledu (čelo x, z; řez y, z; půdorys x, y).
  const o =
    view === 'front' ? { x: b.x, y: b.z } : view === 'section' ? { x: b.y, y: b.z } : { x: b.x, y: b.y };
  return {
    view,
    to: (p) => map.to({ x: o.x + p.x, y: o.y + p.y }),
    from: (q) => {
      const l = map.from(q);
      return { x: l.x - o.x, y: l.y - o.y };
    },
  };
}
