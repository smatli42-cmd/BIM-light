// Výplň kolem pozednice bez otvorů zdi: okno, které sahá nad korunu zdiva, vyřízne i ji – stejně v řezu, 3D a výkazu.
// Nad otvorem a pod ním výplň zůstane.
import { clipRect, difference, planePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { simplePieces } from '../section/pieces.ts';
import type { Wall } from '../wall/types.ts';
import { aboveLevel, baseAt, capPrisms, type Prism } from './prisms.ts';
import { flatPlane, zAt } from './underside.ts';

const without = (
  p: Prism,
  hole: ReturnType<typeof openingFootprint>,
  bottom: number,
  top: number,
): Prism[] => {
  const zs = p.polygon.flatMap((q) => [baseAt(p, q), zAt(p.top, q)]);
  if (Math.min(...zs) >= top || Math.max(...zs) <= bottom) return [p];
  const whole = planePolygon(p.polygon);
  const within = clipRect(whole, hole);
  if (!within.length) return [p];
  const pieces = (polys: typeof within) => polys.flatMap(simplePieces);
  const rest = pieces(difference(whole, [hole])).map((polygon) => ({ ...p, polygon }));
  const over = pieces(aboveLevel(within, p.top, top + 1)).map((polygon) => ({
    ...p,
    polygon,
    bottom: Math.max(p.bottom, top),
  }));
  if (p.bottom >= bottom) return [...rest, ...over];
  const own = pieces(within).map((polygon): Prism => ({ polygon, bottom: p.bottom, top: p.top }));
  const cap = capPrisms(own, bottom);
  const under = [
    ...cap.flat.map((polygon) => ({ polygon, bottom: p.bottom, top: flatPlane(bottom) })),
    ...cap.sloped,
  ];
  return [...rest, ...over, ...under.map((x) => ({ ...x, raised: true as const }))];
};

/** Hranoly výplně po odečtu oken, dveří a nik zdi. */
export const fillWithoutOpenings = (model: Model, wall: Wall, prisms: readonly Prism[]): Prism[] =>
  openingsOf(model, wall.id).reduce<Prism[]>(
    (all, o) => {
      const { bottom, top } = openingLevels(model, o, wall);
      const hole = openingFootprint(model, o, wall);
      return all.flatMap((p) => without(p, hole, bottom, top));
    },
    [...prisms],
  );
