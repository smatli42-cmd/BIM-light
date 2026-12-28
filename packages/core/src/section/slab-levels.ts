// Řez deskou, kterou stěny řežou po výškách různě (sokl a hlavní pás, fronta R1225-2): kousky vrstvy z jednotlivých
// výšek se ořežou na svou výšku a slijí, aby mezi nimi nebyla čára. Šrafa jde přes celou délku slitého kusu.
import { clipRect, rect, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { SlabCutLevel } from '../junction/slab-cut-levels.ts';
import type { CutPiece } from './cut.ts';

const BIG = 1e7;

const span = (p: PlanePolygon, k: 'x' | 'y') => {
  const v = p.outer.map((q) => q[k]);
  return [Math.min(...v), Math.max(...v)] as const;
};

/** Kousky řezu desky: `cut` spočítá celou tloušťku pro jeden úsek, krajní úseky jsou otevřené (spád). */
export function piecesByLevels(
  levels: readonly SlabCutLevel[],
  cut: (level: SlabCutLevel) => CutPiece[],
): CutPiece[] {
  const [only] = levels;
  if (levels.length === 1 && only) return cut(only);
  const pieces = levels.flatMap((l, i) => {
    const [z0, z1] = [i === 0 ? -BIG : l.z0, i === levels.length - 1 ? BIG : l.z1];
    return cut(l).flatMap((p) => {
      const shapes = clipRect(p.shapes, rect(-BIG, z0, BIG, z1));
      return shapes.length ? [{ ...p, shapes }] : [];
    });
  });
  const layers = [...new Set(pieces.map((p) => p.layer))].sort((a, b) => (a ?? 0) - (b ?? 0));
  return layers.flatMap((l) => merged(pieces.filter((p) => p.layer === l)));
}

/** Kousky jedné vrstvy slité do souvislých ploch. */
function merged(pieces: readonly CutPiece[]): CutPiece[] {
  const first = pieces[0];
  if (!first) return [];
  const shapes = pieces.reduce<PlanePolygon[]>((acc, p) => unionAll(acc, p.shapes), []);
  return shapes.map((shape) => {
    const [u0, u1] = span(shape, 'x');
    const y = first.band.path.start.y;
    const path = { kind: 'line' as const, start: { x: u0, y }, end: { x: u1, y } };
    return { ...first, shapes: [shape], band: { ...first.band, path } };
  });
}
