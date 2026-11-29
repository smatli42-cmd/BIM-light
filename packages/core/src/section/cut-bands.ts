// Slití řezaných kousků jedné vrstvy stěny z více výškových pásů napojení (wall/geometry-bands.ts): kousky,
// které se dotýkají, tvoří jednu plochu; pás šrafy (izolace přes šířku) se vezme přes všechny jejich úseky.
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { CutPiece } from './cut.ts';

export interface LayerPiece {
  readonly layer: number;
  readonly piece: CutPiece;
}

const box = (pts: readonly Vec2[]) => ({
  u0: Math.min(...pts.map((p) => p.x)),
  u1: Math.max(...pts.map((p) => p.x)),
  z0: Math.min(...pts.map((p) => p.y)),
  z1: Math.max(...pts.map((p) => p.y)),
});

const touches = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.u0 <= b.u1 + 1 && b.u0 <= a.u1 + 1 && a.z0 <= b.z1 + 1 && b.z0 <= a.z1 + 1;

function merged(pieces: readonly CutPiece[]): CutPiece[] {
  const first = pieces[0];
  if (!first) return [];
  const shapes = pieces
    .slice(1)
    .reduce<PlanePolygon[]>((acc, p) => unionAll(acc, p.shapes), [...first.shapes]);
  return shapes.map((shape) => {
    const b = box(shape.outer);
    const from = pieces.filter((p) => p.shapes.some((s) => touches(box(s.outer), b)));
    const [u0, u1] = [
      Math.min(...from.map((p) => p.band.path.start.x)),
      Math.max(...from.map((p) => p.band.path.start.x - p.band.sideB)),
    ];
    const { start, end } = first.band.path;
    const band = {
      ...first.band,
      path: { kind: 'line' as const, start: { x: u0, y: start.y }, end: { x: u0, y: end.y } },
      sideB: -(u1 - u0),
    };
    return { ...first, shapes: [shape], band };
  });
}

/** Kousky stejné vrstvy slité do souvislých ploch (pořadí vrstev zachované). */
export function mergeLayerPieces(pieces: readonly LayerPiece[]): CutPiece[] {
  const layers = [...new Set(pieces.map((p) => p.layer))].sort((a, b) => a - b);
  return layers.flatMap((l) => merged(pieces.filter((p) => p.layer === l).map((p) => p.piece)));
}
