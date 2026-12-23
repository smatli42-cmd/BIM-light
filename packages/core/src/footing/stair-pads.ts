// Patky venkovního schodiště (díly schodiště, ne samostatné základy) jako podklad pro výkop.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { startFootingOf, supportParts } from '../stair/supports.ts';

export interface GroundPad {
  readonly stairId: Id;
  readonly storeyId: Id;
  readonly outline: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
}

export const groundPads = (m: Model): GroundPad[] =>
  allStairs(m).flatMap((s) => {
    const g = stairGeometry(m, s);
    if (typeof g === 'string' || s.variant.kind !== 'main') return [];
    const pads = [...supportParts(m, s, g, stairSolids(g)).map((p) => p.footing), startFootingOf(s, g)];
    return pads.flatMap((p) =>
      p ? [{ stairId: s.id, storeyId: s.storeyId, outline: p.outline, bottom: p.bottom, top: p.top }] : [],
    );
  });
