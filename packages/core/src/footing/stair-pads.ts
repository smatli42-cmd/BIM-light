// Patky schodiště (díly schodiště, ne samostatné základy): půdorys základů, výkaz a výkop. Pasy, patky a deska jim
// ustoupí, takže se beton v průniku počítá jednou (návrh základů Z2/6).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model, Status } from '../model/types.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { concreteId, startFootingOf, supportParts } from '../stair/supports.ts';

export interface GroundPad {
  readonly stairId: Id;
  readonly storeyId: Id;
  readonly status: Status;
  readonly materialId: Id | null;
  /** Pod sloupkem podesty, nebo pod nástupem. */
  readonly under: 'support' | 'start';
  readonly outline: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
}

function build(m: Model): GroundPad[] {
  return allStairs(m).flatMap((s) => {
    if (s.variant.kind !== 'main' || !(s.startFooting || s.supports.some((x) => x.footing))) return [];
    const g = stairGeometry(m, s);
    if (typeof g === 'string') return [];
    const own = {
      stairId: s.id,
      storeyId: s.storeyId,
      status: s.status,
      materialId: concreteId(m) ?? g.type.materialId,
    };
    const start = startFootingOf(s, g);
    return [
      ...supportParts(m, s, g, stairSolids(g)).flatMap((p) =>
        p.footing ? [{ ...own, under: 'support' as const, ...p.footing }] : [],
      ),
      ...(start ? [{ ...own, under: 'start' as const, ...start }] : []),
    ];
  });
}

export const groundPads = modelMemo(() => '', build);
