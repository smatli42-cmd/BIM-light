// Rovný podhled protažený ke kaslíku v lomu: od místa, kde by sám protnul šikminu, po hranu kaslíku. Nízké příčky ho
// nepřeruší, stěna, která jím prochází, ano.
import type { PlanePolygon } from '../covering/polygon.ts';
import { minus } from '../ceiling/minus.ts';
import type { Vec2 } from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { atBox } from './hull.ts';
import { ccwRing } from './ring.ts';
import { boxWalls } from './sides.ts';
import { solvedBoxes, type BoxSolved, type BoxSpan } from './solve.ts';
import type { BoxSurface } from './surfaces.ts';

export interface BoxStrip {
  readonly box: BoxSolved;
  readonly surface: BoxSurface;
  /** Výška viditelného líce nad ±0,000. */
  readonly top: number;
  /** Plocha od průsečíku ke kaslíku, začíná kousek uvnitř podhledu (`back` mm). */
  readonly area: (back: number) => PlanePolygon[];
}

/** Obdélník kaslíku mezi `x0` a `x1` napříč. */
export const spanRing = (b: BoxSolved, p: Pick<BoxSpan, 's0' | 's1'>, x0: number, x1: number): Vec2[] =>
  ccwRing([
    atBox(b.hull.frame, p.s0, x0),
    atBox(b.hull.frame, p.s0, x1),
    atBox(b.hull.frame, p.s1, x1),
    atBox(b.hull.frame, p.s1, x0),
  ]);

const compute = modelMemo(
  () => '',
  (m): BoxStrip[] =>
    solvedBoxes(m).flatMap((box) =>
      box.spans.flatMap((p) =>
        ([p.left, p.right] as const).flatMap((e, i): BoxStrip[] => {
          const { from, surface, top } = e;
          if (from === null || !surface || box.box.variant.kind !== 'main') return [];
          const out = i ? 1 : -1;
          const walls = boxWalls(m, box.box.status)
            .filter((w) => w.bottom < top && w.top > top + 1)
            .map((w): PlanePolygon => ({ outer: ccwRing(w.ring), holes: [] }));
          const area = (back: number) =>
            minus([{ outer: spanRing(box, p, from + out * back, e.x), holes: [] }], walls);
          return [{ box, surface, top, area }];
        }),
      ),
    ),
);

export const boxStrips = (m: Model): readonly BoxStrip[] => compute(m);
