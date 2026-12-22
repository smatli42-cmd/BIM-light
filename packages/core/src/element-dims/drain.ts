// Dočasné kóty vpusti: od osy ve dvou směrech podle nejdelší hrany střechy – k atice, hraně desky, otvoru a k ose
// další vpusti. Stěny pod střechou se neměří, jen ty, které nad ni vyčnívají.
import type { Drain } from '../flat-roof/types.ts';
import { slabDrains } from '../flat-roof/slab.ts';
import { longestEdgeAngle } from '../flat-roof/surface.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { Obstacle, PieceGap } from '../temp-dims/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { findWall } from '../wall/queries.ts';
import { pointObstacles, pointPiece, readableAngle } from './axes.ts';
import { wallOutlines } from './walls.ts';

/** Hrany desky: obrys (hmota kolem prvku), ostrovy a otvory. */
export function slabObstacles(m: Model, s: Slab): Obstacle[] {
  const target = { kind: 'slab', id: s.id } as const;
  const holes = Object.values(m.slabOpenings).filter((o) => o.hostIds.includes(s.id));
  return [
    { target, edges: facingEdges(s.outline, true), z: null },
    ...(s.holes ?? []).map((h) => ({ target, edges: facingEdges(h), z: null })),
    ...holes.map((o): Obstacle => ({
      target: { kind: 'slabOpening', id: o.id },
      edges: facingEdges(o.outline),
      z: null,
    })),
  ];
}

export function drainGaps(m: Model, d: Drain, around: Model): PieceGap[] {
  const slab = around.elements[d.hostId] ?? m.elements[d.hostId];
  if (slab?.category !== 'slab') return [];
  const angle = readableAngle(longestEdgeAngle(slab.outline));
  const top = slabLevels(around, slab).top;
  const above = (id: Id) => {
    const w = findWall(around, id);
    return !!w && wallHeight(around, w).top > top + 1;
  };
  const others = slabDrains(around, slab.id).filter((x) => x.id !== d.id && x.variant.kind === 'main');
  return pieceGaps(pointPiece(d.id, d.storeyId, d.point, angle), [
    ...wallOutlines(around, d.storeyId).filter((w) => above(w.target.id)),
    ...slabObstacles(around, slab),
    ...others.flatMap((x) => pointObstacles({ kind: 'drain', id: x.id }, x.point, angle)),
  ]);
}
