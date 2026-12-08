// Odečtení ploch ořezávajících prvků od řezaných kusů (vyčleněno z beam-joins.ts, společné pro trámy
// a spojování podle priorit v section/joins.ts). Kus, který zcela zmizí, se vynechá.
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { CutPiece } from './cut.ts';

const box = (rings: readonly (readonly Vec2[])[]) => {
  const pts = rings.flat();
  return {
    x0: Math.min(...pts.map((p) => p.x)),
    x1: Math.max(...pts.map((p) => p.x)),
    y0: Math.min(...pts.map((p) => p.y)),
    y1: Math.max(...pts.map((p) => p.y)),
  };
};

export function minus(pieces: readonly CutPiece[], cutters: readonly (readonly Vec2[])[]): CutPiece[] {
  if (!cutters.length) return [...pieces];
  return pieces.flatMap((p) => {
    const b = box(p.shapes.map((s) => s.outer));
    const near = cutters.filter((c) => {
      const k = box([c]);
      return k.x1 > b.x0 && k.x0 < b.x1 && k.y1 > b.y0 && k.y0 < b.y1;
    });
    if (!near.length) return [p];
    const shapes: PlanePolygon[] = difference(p.shapes, near).filter((s) => polygonsArea([s]) > 1e-3);
    return shapes.length ? [{ ...p, shapes }] : [];
  });
}
