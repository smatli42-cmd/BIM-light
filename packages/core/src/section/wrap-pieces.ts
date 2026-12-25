// Vrstvy zalomené do ostění v řezu stěny (O1, výpočet reveal/section.ts): omítka v nadpraží a v parapetu je
// jeden kus se svou vrstvou, pás zateplení je samostatný kus s vlastním směrem šrafy (šrafa izolace jde přes
// tloušťku pásu, ne přes celou vrstvu) a bez čáry proti své vrstvě.
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { BandFrame } from '../hatch/band.ts';
import type { WrapInSection } from '../reveal/section.ts';
import type { LayerPiece } from './cut-bands.ts';
import type { CutPiece } from './cut.ts';

/** Pás šrafy podél delší strany kusu. */
function bandOf(shape: PlanePolygon): BandFrame {
  const [xs, ys] = [shape.outer.map((q) => q.x), shape.outer.map((q) => q.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const flat = x1 - x0 >= y1 - y0;
  const [end, sideB] = flat ? [{ x: x1, y: y0 }, y1 - y0] : [{ x: x0, y: y1 }, -(x1 - x0)];
  return { path: { kind: 'line', start: { x: x0, y: y0 }, end }, sideA: 0, sideB, extend: 0 };
}

/** Kousky jedné vrstvy doplněné o její zalomení; `base` = údaje kusu vrstvy, kterou rovina jinak neprotíná. */
export function withWraps(
  layer: number,
  pieces: readonly LayerPiece[],
  wraps: readonly WrapInSection[],
  base: Omit<CutPiece, 'shapes' | 'band'>,
  crop: (x: PlanePolygon[]) => PlanePolygon[],
): LayerPiece[] {
  const own = wraps
    .map((w) => ({ kind: w.kind, shapes: crop([...w.shapes]) }))
    .filter((w) => w.shapes.length);
  if (!own.length) return [...pieces];
  const strips = own
    .filter((w) => w.kind === 'insulation')
    .flatMap((w) => w.shapes)
    .map((s): LayerPiece => ({ layer, piece: { ...base, shapes: [s], band: bandOf(s), strip: true } }));
  const bent = own.filter((w) => w.kind === 'finish').flatMap((w) => w.shapes);
  const [first] = bent;
  if (!first) return [...pieces, ...strips];
  const shapes = [...pieces.map((p) => p.piece.shapes), bent].reduce<PlanePolygon[]>(
    (a, s) => unionAll(a, s),
    [],
  );
  const band = pieces[0]?.piece.band ?? bandOf(first);
  return [{ layer, piece: { ...base, shapes, band } }, ...strips];
}
