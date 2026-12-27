// Osy kusu: počátek, směr doprava a směr dozadu při pohledu na čelo. Sestava má osy prvního člena. Kus stojící
// šikmo má tedy čelo ve výkrese vždy rovně a posun ani otočení v místnosti výkres nezmění.
import type { Vec3 } from '../covering/frame.ts';
import { cabinetBox, cabinetFrame, boardBox } from '../cabinet/frame.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { partSolids, scopeOf, shownPart, targetIds } from './scope.ts';
import type { PieceDrawing } from './types.ts';

export interface PieceAxes {
  readonly origin: Vec2;
  /** Doprava při pohledu na čelo. */
  readonly right: Vec2;
  /** Od čela dozadu. */
  readonly back: Vec2;
  /** Spodek kusu nad ±0,000. */
  readonly z0: number;
}

/** Osy jedné skříně nebo předmětu. */
export function axesOf(m: Model, id: Id): PieceAxes | null {
  const c = m.cabinets?.[id];
  if (c) {
    const f = cabinetFrame(m, c);
    return { origin: f.origin, right: f.ex, back: f.ey, z0: f.z0 };
  }
  const it = m.items?.[id];
  const f = it && itemFrame(m, it, 0);
  if (!f) return null;
  const back = { x: -f.ey.x + 0, y: -f.ey.y + 0 };
  return { origin: f.origin, right: { x: back.y, y: -back.x + 0 }, back, z0: f.z0 };
}

/** Kus, jehož osy výkres má: skříň / předmět sám, u sestavy první člen, u výkresu části první vybraný kus. */
export const leadId = (m: Model, d: PieceDrawing): Id | undefined =>
  [...(d.parts?.map((p) => p.id) ?? []), ...targetIds(m, d.targetId)].find((id) => axesOf(m, id));

/** Bod půdorysu na místě (x doprava, y dozadu) od počátku os. */
export const onAxes = (a: PieceAxes, x: number, y: number): Vec2 => ({
  x: a.origin.x + a.right.x * x + a.back.x * y,
  y: a.origin.y + a.right.y * x + a.back.y * y,
});

export const toAxes = (a: PieceAxes, p: Vec2): Vec2 => {
  const [vx, vy] = [p.x - a.origin.x, p.y - a.origin.y];
  return { x: vx * a.right.x + vy * a.right.y, y: vx * a.back.x + vy * a.back.y };
};

/** Obálka v osách kusu: x doprava, y od čela dozadu, z nad ±0,000. */
export interface PieceBox {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Body těles jednoho kusu výkresu (jen vybrané dílce). */
function pointsOf(m: Model, d: PieceDrawing, id: Id): Vec3[] {
  const c = m.cabinets?.[id];
  const w = m.worktops?.[id];
  const it = m.items?.[id];
  const xs = c
    ? partSolids(shownPart({ ...m, pieceDrawings: { [d.id]: d } }, { piece: { drawingId: d.id } }, c), cabinetSolids(m, c)) // prettier-ignore
    : w
      ? worktopSolids(m, w)
      : it
        ? itemSolids(m, it)
        : [];
  return xs.flatMap((x) => x.faces.flat());
}

const mm = (v: number) => Math.round(v * 10) / 10 + 0;

/** Obálka všeho, co výkres ukazuje; null = kus nemá tělesa. */
export function pieceBox(m: Model, d: PieceDrawing, a: PieceAxes): PieceBox | null {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const id of scopeOf(m, d))
    for (const p of pointsOf(m, d, id)) {
      const q = toAxes(a, p);
      [b.x0, b.x1] = [Math.min(b.x0, q.x), Math.max(b.x1, q.x)];
      [b.y0, b.y1] = [Math.min(b.y0, q.y), Math.max(b.y1, q.y)];
      [b.z0, b.z1] = [Math.min(b.z0, p.z), Math.max(b.z1, p.z)];
    }
  if (b.x0 > b.x1) return null;
  return { x0: mm(b.x0), x1: mm(b.x1), y0: mm(b.y0), y1: mm(b.y1), z0: mm(b.z0), z1: mm(b.z1) };
}

/** Kolik mm od svislé příčky nebo police řez uhne, ať ji neřeže podél. */
const ASIDE = 30;

/**
 * Výchozí poloha řezu v rozpětí a–b: uprostřed, ale ne podél desky, která tam stojí (příčka, police) – ta by se
 * vyšrafovala celá. `spans` = rozsahy takových desek.
 */
export function clearMiddle(a: number, b: number, spans: readonly (readonly [number, number])[]): number {
  let at = (a + b) / 2;
  for (let i = 0; i < 5; i++) {
    const hit = spans.find(([lo, hi]) => at >= lo - 1 && at <= hi + 1);
    if (!hit || hit[1] + ASIDE >= b) return at;
    at = hit[1] + ASIDE;
  }
  return at;
}

/** Rozsahy desek kolmých na osu řezu (skříně rovnoběžné s osami výkresu). */
export function boardSpans(
  m: Model,
  d: PieceDrawing,
  a: PieceAxes,
  axis: 'x' | 'y' | 'z',
): [number, number][] {
  const want = axis === 'x' ? 'side' : axis === 'y' ? 'front' : 'flat';
  return [...scopeOf(m, d)].flatMap((id) => {
    const c = m.cabinets?.[id];
    const own = c && axesOf(m, id);
    if (!c || !own || Math.abs(own.right.x * a.right.x + own.right.y * a.right.y) < 0.9999) return [];
    const { dx } = cabinetBox(c);
    if (!dx) return [];
    return c.boards
      .filter((b) => b.orientation === want)
      .map((b): [number, number] => {
        const k = boardBox(b);
        if (axis === 'z') return [own.z0 + k.z, own.z0 + k.z + k.dz];
        const p = toAxes(a, onAxes(own, k.x, k.y));
        const q = toAxes(a, onAxes(own, k.x + k.dx, k.y + k.dy));
        return axis === 'x'
          ? [Math.min(p.x, q.x), Math.max(p.x, q.x)]
          : [Math.min(p.y, q.y), Math.max(p.y, q.y)];
      });
  });
}
