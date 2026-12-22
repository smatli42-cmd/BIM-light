// Dočasné kóty schodiště v půdorysu: světlá vzdálenost obrysu (nášlapy a podesty) ke stěnám, jinému schodišti,
// sloupkům a nábytku. Osy podle nástupního ramene: front = před nástupem, left / right ve směru výstupu.
import { allBeams } from '../beam/queries.ts';
import { beamSlope, beamSolid } from '../beam/geometry.ts';
import { beamOutline } from '../beam/pick.ts';
import { POST_SLOPE } from './beam.ts';
import { pieceObstacles } from '../furniture-dims/obstacles.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { flightDir, flightZones } from '../stair/footprint.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import type { Stair } from '../stair/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { DimPiece, Obstacle, PieceGap, PiecePart } from '../temp-dims/types.ts';

/** Konstrukce pod nášlapem (mm): nábytek níž pod ramenem posunu nevadí. */
const UNDER = 300;

function stairParts(m: Model, s: Stair): PiecePart[] {
  const g = stairGeometry(m, s);
  if (typeof g === 'string') return [];
  const part = (x: { outline: PiecePart['outline']; z: number }) => ({
    outline: x.outline,
    z0: x.z - UNDER,
    z1: x.z,
  });
  return [...g.layout.treads.map(part), ...g.layout.landings.map(part)];
}

export function stairPiece(m: Model, s: Stair): DimPiece | null {
  const first = flightZones(s.footprint)[0];
  const parts = stairParts(m, s);
  if (!first || !parts.length) return null;
  const up = flightDir(first.z);
  const angle = (Math.atan2(up.y, up.x) * 180) / Math.PI - 90;
  return { storeyId: s.storeyId, angle, parts, own: new Set([s.id]), outer: true };
}

/** Okolí schodiště podlaží bez něj samého – při tažení se nemění. */
const stairAround = modelMemo(
  (storeyId: Id, stairId: Id) => `${storeyId}|${stairId}`,
  (m, storeyId: Id, stairId: Id): Obstacle[] => {
    const stairs = allStairs(m)
      .filter((x) => x.id !== stairId && x.storeyId === storeyId && x.variant.kind === 'main')
      .flatMap((x) =>
        stairParts(m, x).map((q): Obstacle => ({
          target: { kind: 'stair', id: x.id },
          edges: facingEdges(q.outline),
          z: [q.z0, q.z1],
        })),
      );
    const posts = allBeams(m)
      .filter((b) => b.storeyId === storeyId && b.variant.kind === 'main' && beamSlope(b) > POST_SLOPE)
      .map((b): Obstacle => {
        const zs = beamSolid(m, b)
          .faces.flat()
          .map((p) => p.z);
        return {
          target: { kind: 'beam', id: b.id },
          edges: facingEdges(beamOutline(m, b)),
          z: [Math.min(...zs), Math.max(...zs)],
        };
      });
    return [...pieceObstacles(m, { storeyId, own: new Set([stairId]) }), ...stairs, ...posts];
  },
);

export function stairGaps(m: Model, s: Stair, around: Model): PieceGap[] {
  const p = stairPiece(m, s);
  return p ? pieceGaps(p, stairAround(around, s.storeyId, s.id)) : [];
}
