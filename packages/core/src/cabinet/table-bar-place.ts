// Kde stojí nohy stolu: osy rohových nohou z odsazení, poloha vázaná ke kraji nebo ose desky a rozměr natočeného
// profilu. Z toho skládá nohy a luby table-bars.ts.
import type { Vec2 } from '../geometry/index.ts';
import { ringPolygon } from '../profile/contour.ts';
import { profileContour, profileSize } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { insideFactor } from './table-outline.ts';
import { insetSideOf, TABLE_INSET, type BarAt, type ShapedTable } from './table.ts';

/** Rozměr průřezu v osách desky (natočený profil). */
export interface BarSize {
  readonly w: number;
  readonly h: number;
}

export type Side = 'low' | 'high';
/** Rohové nohy: strana podél šířky a hloubky. */
export const CORNERS: Readonly<Record<string, readonly [Side, Side]>> = {
  'leg:fl': ['low', 'low'],
  'leg:fr': ['high', 'low'],
  'leg:bl': ['low', 'high'],
  'leg:br': ['high', 'high'],
};
/** Rozměr průřezu po natočení o `roll` (°). */
export function barSize(p: ProfileDef, roll: number): BarSize {
  const { width: w, height: h } = profileSize(p);
  if (roll % 180 === 0) return { w, h };
  if (roll % 90 === 0) return { w: h, h: w };
  const a = (roll * Math.PI) / 180;
  const pts = ringPolygon(profileContour(p)).map((q) => ({
    x: q.x * Math.cos(a) - q.y * Math.sin(a),
    y: q.x * Math.sin(a) + q.y * Math.cos(a),
  }));
  const span = (k: 'x' | 'y') =>
    Math.round((Math.max(...pts.map((q) => q[k])) - Math.min(...pts.map((q) => q[k]))) * 10) / 10;
  return { w: span('x'), h: span('y') };
}

interface Axes {
  readonly xs: readonly [number, number];
  readonly ys: readonly [number, number];
}

/**
 * Osy rohových nohou (x, y): u obdélníku odsazené od konců a boků, u kulaté desky v rozích vepsaného čtverce;
 * u zaoblené a oválné desky přisunuté ke středu, aby noha nečněla ven (table-outline.ts).
 */
export function legAxes(p: ShapedTable, { w, h }: BarSize): Axes {
  const inset = p.inset ?? TABLE_INSET;
  if (p.shape === 'round') {
    const r = p.width / 2;
    const a = Math.max(0, (r - inset) / Math.SQRT2 - Math.max(w, h) / 2);
    return { xs: [r - a, r + a], ys: [r - a, r + a] };
  }
  const side = insetSideOf(p);
  const half = { x: p.width / 2 - inset, y: p.depth / 2 - side };
  const s = insideFactor(p.outline, p.width, p.depth, half, Math.min(inset, side));
  const [dx, dy] = [half.x * (1 - s), half.y * (1 - s)];
  return {
    xs: [inset + w / 2 + dx, p.width - inset - w / 2 - dx],
    ys: [side + h / 2 + dy, p.depth - side - h / 2 - dy],
  };
}

/** Vejdou se rohové nohy vedle sebe? */
export function legRoom(prof: ProfileDef, p: ShapedTable): boolean {
  const z = barSize(prof, p.legRoll ?? 0);
  const { xs, ys } = legAxes(p, z);
  return xs[1] - xs[0] >= z.w + 20 && ys[1] - ys[0] >= z.h + 20;
}

const clamp = (v: number, half: number, len: number) => Math.min(Math.max(v, half), len - half);

/** Osa na desce délky `len` podle uložené polohy; `auto` = osy rohových nohou, `size` = rozměr průřezu. */
export function placed(at: BarAt, len: number, auto: readonly [number, number], size: number): number {
  if (at.side === 'mid') return clamp(len / 2 + (at.d ?? 0), size / 2, len);
  if (at.d === undefined) return auto[at.side === 'low' ? 0 : 1];
  return clamp(at.side === 'low' ? at.d + size / 2 : len - at.d - size / 2, size / 2, len);
}

/** Noha zadaná ručně nesmí čnít z kulaté nebo tvarované desky – přisune se ke středu. */
export function underTop(p: ShapedTable, q: Vec2, z: BarSize): Vec2 {
  const [cx, cy] = [p.width / 2, p.depth / 2];
  if (p.shape === 'round') {
    const far = Math.hypot(Math.abs(q.x - cx) + z.w / 2, Math.abs(q.y - cy) + z.h / 2);
    const k =
      far > cx ? Math.max(0, (cx - Math.hypot(z.w, z.h) / 2) / (Math.hypot(q.x - cx, q.y - cy) || 1)) : 1;
    return k < 1 ? { x: cx + (q.x - cx) * k, y: cy + (q.y - cy) * k } : q;
  }
  if (!p.outline) return q;
  const half = { x: Math.abs(q.x - cx) + z.w / 2, y: Math.abs(q.y - cy) + z.h / 2 };
  const k = insideFactor(p.outline, p.width, p.depth, half, 0);
  return k < 1 ? { x: cx + (q.x - cx) * k, y: cy + (q.y - cy) * k } : q;
}
