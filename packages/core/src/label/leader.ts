// Odkazová čára popisky (docs/navrh-editor-popisek.md 3.6 a 9/8): kreslí se, až když je celá popiska mimo obrys
// prvku. Tečka stojí uvnitř prvku, šipka a čára bez zakončení končí na jeho obrysu. Nic z toho se neukládá.
import { segmentPolygonHit, polygonsTouch } from '../geometry/polygon-touch.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { PaperShape } from './shape.ts';
import type { LabelType, LeaderEnd } from './types.ts';

/** Obrys prvku na výkrese a jeho střed. */
export interface PieceOutline {
  readonly outline: readonly Vec2[];
  readonly center: Vec2;
  /** Čára bez zakončení vede až do středu (okno a dveře: ke středu rámu), ne jen k obrysu. */
  readonly toCenter?: boolean;
}

export interface Leader {
  readonly points: readonly Vec2[];
  readonly end: LeaderEnd;
}

/** Vodorovný začátek lomené čáry (mm na papíře). */
const STUB = 3;

/** Bod obrysu na spojnici od `from` ke středu prvku (nejbližší k `from`). */
export function outlinePoint(from: Vec2, p: PieceOutline): Vec2 {
  const t = segmentPolygonHit(from, p.center, p.outline, 'first') ?? 1;
  return { x: from.x + (p.center.x - from.x) * t, y: from.y + (p.center.y - from.y) * t };
}

/** Celá popiska leží mimo obrys prvku. */
export const labelOutside = (
  areas: readonly (readonly Vec2[])[],
  piece: Pick<PieceOutline, 'outline'> | null,
): boolean => !!piece && piece.outline.length > 2 && areas.every((a) => !polygonsTouch(a, piece.outline));

const between = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Začátek čáry na okraji tvaru směrem k `to`, za řádky, přes které by jinak vedla. */
function startPoint(s: PaperShape, areas: readonly (readonly Vec2[])[], from: Vec2, to: Vec2, scale: number) {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const edge =
    s.radius !== null
      ? (s.radius * scale) / len
      : (segmentPolygonHit(from, to, areas[0] as readonly Vec2[], 'last') ?? 0);
  const past = areas.slice(1).map((a) => segmentPolygonHit(from, to, a, 'last') ?? 0);
  return between(from, to, Math.max(edge, ...past));
}

/** Čára popisky v souřadnicích výkresu; `place` převede bod papíru popisky na výkres. */
export function labelLeader(
  t: LabelType,
  s: PaperShape,
  piece: PieceOutline,
  place: (p: Vec2) => Vec2,
  scale: number,
): Leader | null {
  const from = place(s.center);
  const { end, path } = t.leader;
  const inside = end === 'dot' || (end === 'none' && piece.toCenter);
  const to = inside ? piece.center : outlinePoint(from, piece);
  const areas = s.areas.map((a) => a.map(place));
  const right = to.x >= from.x;
  if (s.shelf) return { points: [place(s.shelf[right ? 1 : 0]), to], end };
  const start = startPoint(s, areas, from, to, scale);
  if (Math.hypot(to.x - start.x, to.y - start.y) < 1) return null;
  if (path === 'elbow') {
    const xs = areas.flat().map((p) => p.x);
    const side = { x: right ? Math.max(...xs) : Math.min(...xs), y: from.y };
    const knee = { x: side.x + (right ? 1 : -1) * STUB * scale, y: from.y };
    // Prvek přímo nad nebo pod popiskou: lomená čára by se vracela, zůstane rovná.
    if (right ? knee.x < to.x : knee.x > to.x) return { points: [side, knee, to], end };
  }
  return { points: [start, to], end };
}
