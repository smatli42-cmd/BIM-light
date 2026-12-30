// Zobrazení tvaru 2D kresby: posun, otočení a zrcadlení (služba přesunu a kopie výběru). Zrcadlení obrací
// směr oblouků (bulge se znaménkem, u oblouku se prohodí začátek a konec), délky zůstávají.
import type { Vec2 } from '../geometry/index.ts';
import { mapDim } from './dim2d-map.ts';
import type { DraftPath, DraftShape } from './types.ts';

export type PointMap = (p: Vec2) => Vec2;

const polar = (c: Vec2, r: number, a: number): Vec2 => ({
  x: c.x + r * Math.cos(a),
  y: c.y + r * Math.sin(a),
});
const angle = (c: Vec2, p: Vec2) => Math.atan2(p.y - c.y, p.x - c.x);

export function mapDraftPath(p: DraftPath, f: PointMap, mirrored: boolean): DraftPath {
  return {
    points: p.points.map(f),
    bulges: p.bulges.map((b) => (mirrored ? -b : b)),
    closed: p.closed,
  };
}

/** Tvar zobrazený funkcí `f` (shodnost); `mirrored` = zrcadlení (obrátí směr oblouků). */
export function mapShape(s: DraftShape, f: PointMap, mirrored: boolean): DraftShape {
  switch (s.kind) {
    case 'line':
      return { ...s, a: f(s.a), b: f(s.b) };
    case 'polyline':
      return { ...s, path: mapDraftPath(s.path, f, mirrored) };
    case 'circle':
      return { ...s, center: f(s.center) };
    case 'arc': {
      const c = f(s.center);
      const a0 = angle(c, f(polar(s.center, s.radius, s.start)));
      const a1 = angle(c, f(polar(s.center, s.radius, s.end)));
      return { ...s, center: c, start: mirrored ? a1 : a0, end: mirrored ? a0 : a1 };
    }
    case 'hatch':
      return {
        ...s,
        boundary: mapDraftPath(s.boundary, f, mirrored),
        holes: s.holes.map((h) => mapDraftPath(h, f, mirrored)),
      };
    // Text zůstává vodorovný a čitelný i po otočení a zrcadlení (Archicad: text bez natočení).
    case 'text':
      return { ...s, at: f(s.at) };
    case 'label':
      return { ...s, tip: f(s.tip), elbow: f(s.elbow), ...(s.tips && { tips: s.tips.map(f) }) };
    case 'dim':
      return mapDim(s, f);
  }
}

export const translateShape = (s: DraftShape, v: Vec2): DraftShape =>
  mapShape(s, (p) => ({ x: p.x + v.x, y: p.y + v.y }), false);

/** Řídicí body tvaru (úchyty): konce, vrcholy, střed oblouku a kružnice. */
export function shapeVertices(s: DraftShape): Vec2[] {
  switch (s.kind) {
    case 'line':
      return [s.a, s.b];
    case 'polyline':
      return [...s.path.points];
    case 'arc':
      return [polar(s.center, s.radius, s.start), polar(s.center, s.radius, s.end), s.center];
    case 'circle':
      return [s.center, polar(s.center, s.radius, 0)];
    case 'hatch':
      return [...s.boundary.points, ...s.holes.flatMap((h) => h.points)];
    case 'text':
      return [s.at];
    // Popiska nábytku má jediný úchyt – střed kolečka.
    case 'label':
      return s.link ? [s.elbow] : [s.tip, s.elbow, ...(s.tips ?? [])];
    case 'dim':
      return [...s.points];
  }
}

/** Tvar s posunutým úchytem `index` (pořadí jako `shapeVertices`) do bodu `to`. */
export function withVertex(s: DraftShape, index: number, to: Vec2): DraftShape {
  const set = (pts: readonly Vec2[], i: number) => pts.map((p, k) => (k === i ? to : p));
  switch (s.kind) {
    case 'line':
      return index === 0 ? { ...s, a: to } : { ...s, b: to };
    case 'polyline':
      return { ...s, path: { ...s.path, points: set(s.path.points, index) } };
    case 'circle':
      return index === 0
        ? { ...s, center: to }
        : { ...s, radius: Math.hypot(to.x - s.center.x, to.y - s.center.y) };
    case 'arc':
      if (index === 2) return { ...s, center: to };
      // Konec oblouku: změní se úhel i poloměr (Archicad – tažení konce po paprsku ze středu).
      return {
        ...s,
        radius: Math.hypot(to.x - s.center.x, to.y - s.center.y),
        ...(index === 0 ? { start: angle(s.center, to) } : { end: angle(s.center, to) }),
      };
    case 'hatch': {
      const n = s.boundary.points.length;
      if (index < n) return { ...s, boundary: { ...s.boundary, points: set(s.boundary.points, index) } };
      let k = index - n;
      const holes = s.holes.map((h) => {
        const hit = k >= 0 && k < h.points.length ? { ...h, points: set(h.points, k) } : h;
        k -= h.points.length;
        return hit;
      });
      return { ...s, holes };
    }
    case 'text':
      return { ...s, at: to };
    case 'label':
      if (index > 1 && s.tips) return { ...s, tips: set(s.tips, index - 2) };
      return index === 0 && !s.link ? { ...s, tip: to } : { ...s, elbow: to };
    case 'dim':
      return { ...s, points: set(s.points, index) };
  }
}
