// Dočasné kóty střechy v půdorysu (standard ručního kreslení 2.6, etapa RK7): od referenční čáry (obrysu) ven ke
// stěnám, deskám a jiným střechám podlaží. Stěny, na kterých střecha leží, měření nezastaví – měří se za ně.
import { longestEdgeAngle } from '../flat-roof/surface.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { Obstacle, PieceGap } from '../temp-dims/types.ts';
import { readableAngle } from './axes.ts';
import { wallOutlines } from './walls.ts';

export function roofGaps(r: Roof, around: Model): PieceGap[] {
  const others = allRoofs(around)
    .filter((x) => x.id !== r.id && x.storeyId === r.storeyId && x.variant.kind === 'main' && !x.generator)
    .map((x): Obstacle => ({ target: { kind: 'roof', id: x.id }, edges: facingEdges(x.outline), z: null }));
  const slabs = Object.values(around.elements)
    .filter((e) => e.category === 'slab')
    .filter((e) => e.storeyId === r.storeyId && e.variant.kind === 'main')
    .map((e): Obstacle => ({ target: { kind: 'slab', id: e.id }, edges: facingEdges(e.outline), z: null }));
  const piece = {
    storeyId: r.storeyId,
    angle: readableAngle(longestEdgeAngle(r.outline)),
    parts: [{ outline: r.outline, z0: 0, z1: 0 }],
    own: new Set([r.id]),
    line: true,
    outer: true,
  };
  const all = [...wallOutlines(around, r.storeyId), ...others, ...slabs];
  return pieceGaps(
    piece,
    all.map((o) => ({ ...o, near: 0 })),
  );
}
