// Společné kusy řezu a detailu stupně: okolní desky a podlahy, díly v řezu a za řezem, uložení nosného dílu.
import { STAIR_AROUND, type PlanePolygon, type StairPart, type StairTypeCut } from '@bim-light/core';
import { dim, f1, path, type DimOptions } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { layerShape, typeOutline, type Ink } from '../layer-picture/layer-shape.ts';
import type { Mapper } from '../window-picture/base.ts';
import { pieceKey } from './keys.ts';

const ringD = (shapes: readonly PlanePolygon[], map: Mapper): string =>
  shapes
    .flatMap((s) => [s.outer, ...s.holes])
    .map((r) => `${path(r.map((q): P2 => map(q.x, q.y)))}Z`)
    .join('');

/** Díl za rovinou řezu (boční schodnice): světlá plocha se silným obrysem. */
function behind(shapes: readonly PlanePolygon[], map: Mapper, k: string): string {
  const d = ringD(shapes, map);
  return `<g data-d="${k}"><path class="bf" d="${d}"/><path class="lo lo1" d="${d}"/><path class="hz" d="${d}"/></g>`;
}

/** Desky pod podlahou, díly za řezem a řez po dílech. */
export function cutBody(ink: Ink, c: StairTypeCut, parts: readonly StairPart[], map: Mapper): string {
  const key = (i: number | null) => {
    const p = parts[i ?? -1];
    return p ? pieceKey(p, i ?? 0) : '';
  };
  return (
    c.env.map((p) => layerShape(ink, p, map, { env: true })).join('') +
    c.behind.map((b) => behind(b.shapes, map, key(b.index))).join('') +
    typeOutline(c.own, map) +
    c.own.map((p) => layerShape(ink, p, map, { k: key(p.layer) })).join('')
  );
}

/** Podlaha nad deskou a čára hotové podlahy. */
export function floorAt(map: Mapper, [x0, x1]: P2, top: number, depth: number): string {
  const [a, b] = [map(x0, top), map(x1, top - depth)];
  const fill = depth > 0 ? `<path class="en2" d="${path([a, [b[0], a[1]], b, [a[0], b[1]]])}Z"/>` : '';
  return `${fill}<path class="gl" d="M${f1(a[0])} ${f1(a[1])}H${f1(b[0])}"/>`;
}

const pointsOf = (shapes: readonly PlanePolygon[]) => shapes.flatMap((s) => s.outer);

/** Uložení nosného dílu dole a nahoře: hrana a kroužek, ukážou se u pole. */
export function endMarks(
  c: StairTypeCut,
  bearing: readonly number[],
  map: Mapper,
  ends: 'both' | 'foot' = 'both',
): string {
  const pts = pointsOf([
    ...c.own.filter((p) => bearing.includes(p.layer ?? -1)).flatMap((p) => p.shapes),
    ...c.behind.filter((b) => bearing.includes(b.index)).flatMap((b) => b.shapes),
  ]);
  if (!pts.length) return '';
  const low = Math.min(...pts.map((p) => p.y));
  const right = Math.max(...pts.map((p) => p.x));
  const xs = pts.filter((p) => p.y < low + 2).map((p) => p.x);
  const ys = pts.filter((p) => p.x > right - 2).map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const mark = (k: string, a: P2, b: P2) =>
    `<g data-d="${k}"><path class="he" d="${path([a, b])}"/>` +
    `<circle class="he" cx="${f1((a[0] + b[0]) / 2)}" cy="${f1((a[1] + b[1]) / 2)}" r="22"/></g>`;
  const foot = mark('foot', map(x0, low), map(x1, low));
  return ends === 'foot' ? foot : foot + mark('head', map(right, y0), map(right, y1));
}

/** Kóta s podkladem papíru pod číslem (leží na šrafě). */
export const dimOn = (a: P2, b: P2, label: string, o: DimOptions): string =>
  dim(a, b, label, o).replace('<text ', '<text class="bg" ');

export { STAIR_AROUND as AROUND };
