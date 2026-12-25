// Sklopený řez pasem v půdorysu základů (návrh 3.10, maketa V1): příčný řez překlopený kolem základové spáry do roviny
// výkresu. Spára leží v místě řezu napříč pasem, výšky jdou podél pasu doprava (nahoru), u konce pasu zpátky.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { stripExtentOf, type FootingSolved } from './foundation.ts';
import { taperOf, type PartLevel } from './levels.ts';
import { ownWidth, partSpan, topSpan } from './resolve.ts';
import type { FootingWidth } from './types.ts';

export interface FoldedPart {
  readonly materialId: Id;
  readonly outline: readonly Vec2[];
  /** Ložné spáry tvárnic po modulu bednění. */
  readonly rows: readonly (readonly [Vec2, Vec2])[];
}

export interface FoldedDrawing {
  readonly id: Id;
  readonly parts: readonly FoldedPart[];
  /** Místo řezu na ose pasu a směr výšek (úchyt a posun). */
  readonly at: Vec2;
  readonly dir: Vec2;
  /** Obdélník kolem celého řezu. */
  readonly box: readonly Vec2[];
}

/** Bod řezu: `z` = mm nad spárou, `o` = od čáry středu nosné vrstvy (doleva kladně). */
type Place = (z: number, o: number) => Vec2;

const quad = (at: Place, z0: number, z1: number, lo: number, hi: number): Vec2[] => [
  at(z0, lo),
  at(z1, lo),
  at(z1, hi),
  at(z0, hi),
];

function partShape(
  s: FootingSolved,
  x: PartLevel,
  bottom: number,
  at: Place,
): FoldedPart & { hi: number; lo: number } {
  const base = { path: s.base, width: s.hostWidth, outward: s.outward };
  const span = (w: FootingWidth) => partSpan(w, ownWidth(s.type, s.values, s.hostWidth, w), base, s.values);
  const { lo, hi } = span(x.part.width);
  const [z0, z1] = [x.z0 - bottom, x.z1 - bottom];
  const { module, topWidth, profile, materialId } = x.part;
  const rows = module
    ? Array.from({ length: Math.max(0, Math.ceil((z1 - z0) / module - 1e-6) - 1) }, (_, i) => {
        const z = z0 + module * (i + 1);
        return [at(z, lo), at(z, hi)] as const;
      })
    : [];
  if (profile === 'rect' || !topWidth) return { materialId, outline: quad(at, z0, z1, lo, hi), rows, lo, hi };
  const taper = taperOf(x);
  if (taper) {
    const [up, mid] = [topSpan({ lo, hi }, span(topWidth)), taper.z0 - bottom];
    const low = mid - z0 > 0.01 ? [at(z0, lo), at(mid, lo)] : [at(z0, lo)];
    const high = mid - z0 > 0.01 ? [at(mid, hi), at(z0, hi)] : [at(z0, hi)];
    return { materialId, outline: [...low, at(z1, up.lo), at(z1, up.hi), ...high], rows, lo, hi };
  }
  const [top, mid] = [span(topWidth), (z0 + z1) / 2];
  const outline = [
    ...[at(z0, lo), at(mid, lo), at(mid, top.lo), at(z1, top.lo)],
    ...[at(z1, top.hi), at(mid, top.hi), at(mid, hi), at(z0, hi)],
  ];
  return { materialId, outline, rows, lo, hi };
}

/** Sklopené řezy pasu; každý bere skladbu úseku, ve kterém leží. */
export function foldedDrawings(m: Model, s: FootingSolved): FoldedDrawing[] {
  const extent = stripExtentOf(m, s);
  if (!extent) return [];
  return (s.footing.foldedSections ?? []).flatMap(({ id, at }): FoldedDrawing[] => {
    const seg = s.segments.find((x) => at < x.to) ?? s.segments[s.segments.length - 1];
    // Pas se mohl zkrátit; značka za koncem čeká, až se zase prodlouží.
    if (!seg?.parts.length || at > extent.length + 0.5) return [];
    const { point, tangent, normal } = stationAt(s.base, extent.start + at);
    const height = Math.max(...seg.parts.map((p) => p.z1)) - seg.bottom;
    const right = tangent.x > 1e-6 || (Math.abs(tangent.x) <= 1e-6 && tangent.y > 0) ? 1 : -1;
    const room = right > 0 ? extent.length - at : at;
    const k = room < height && extent.length - room >= height ? -right : right;
    const dir = { x: tangent.x * k, y: tangent.y * k };
    const place: Place = (z, o) => ({
      x: point.x + dir.x * z + normal.x * o,
      y: point.y + dir.y * z + normal.y * o,
    });
    const parts = seg.parts.map((p) => partShape(s, p, seg.bottom, place));
    const [lo, hi] = [Math.min(...parts.map((p) => p.lo)), Math.max(...parts.map((p) => p.hi))];
    return [
      {
        id,
        parts: parts.map(({ materialId, outline, rows }) => ({ materialId, outline, rows })),
        at: place(0, (lo + hi) / 2),
        dir,
        box: quad(place, 0, height, lo, hi),
      },
    ];
  });
}
