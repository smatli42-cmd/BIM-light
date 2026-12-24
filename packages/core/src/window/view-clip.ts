// Ořez okna na výkres řezu: okno v pohledu se kreslí jen v šířce úseků čáry řezu, které ho vidí (v pásmu od
// roviny úseku do hloubky pohledu), a okno v řezu i v pohledu jen v rozsahu výšky – stejně jako jeho stěna
// (section/projection.ts, cropToRange). Revize 2026-12-24 RV-34.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { ViewMark } from './view-marks.ts';

export interface ViewBox {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

const BIG = 1e7;

/** Části výkresu, kde je vidět rovina v hloubce d (měřeno od počátku), a její hloubka za rovinou úseku. */
export function viewBoxes(f: SectionFrame, d: number, u: number): { boxes: ViewBox[]; depth: number } | null {
  const seen = f.parts.filter((p) => d - p.d0 >= 0 && d - p.d0 <= f.depth);
  const [first] = seen;
  if (!first) return null;
  const [z0, z1] = f.range ? [f.range.bottom, f.range.top] : [-BIG, BIG];
  const boxes: ViewBox[] = [];
  for (const p of [...seen].sort((a, b) => a.u0 - b.u0)) {
    const last = boxes.at(-1);
    if (last && p.u0 <= last.u1 + 1e-3) boxes[boxes.length - 1] = { ...last, u1: Math.max(last.u1, p.u1) };
    else boxes.push({ u0: p.u0, u1: p.u1, z0, z1 });
  }
  const own = seen.find((p) => u >= p.u0 && u <= p.u1) ?? first;
  return { boxes, depth: d - own.d0 };
}

/** Leží body celé v jedné části výkresu (nic se neořezává)? */
export const allInside = (pts: readonly Vec2[], boxes: readonly ViewBox[]): boolean =>
  boxes.some((b) =>
    pts.every((p) => p.x >= b.u0 - 0.5 && p.x <= b.u1 + 0.5 && p.y >= b.z0 - 0.5 && p.y <= b.z1 + 0.5),
  );

export const clipShapes = (shapes: readonly PlanePolygon[], boxes: readonly ViewBox[]): PlanePolygon[] =>
  boxes.flatMap((b) => clipRect(shapes, rect(b.u0, b.z0, b.u1, b.z1)));

/** Část úsečky v okně výkresu (Liang–Barsky); null = celá venku. */
function clipSegment(a: Vec2, b: Vec2, w: ViewBox): [Vec2, Vec2] | null {
  const d = { x: b.x - a.x, y: b.y - a.y };
  let [t0, t1] = [0, 1];
  for (const [p, q] of [
    [-d.x, a.x - w.u0],
    [d.x, w.u1 - a.x],
    [-d.y, a.y - w.z0],
    [d.y, w.z1 - a.y],
  ] as const) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  if (t1 - t0 < 1e-9) return null;
  const at = (t: number): Vec2 => ({ x: a.x + d.x * t, y: a.y + d.y * t });
  return [at(t0), at(t1)];
}

/** Značky okna oříznuté na výkres: z uzavřené značky zbydou jednotlivé úsečky. */
export const clipMarks = (marks: readonly ViewMark[], boxes: readonly ViewBox[]): ViewMark[] =>
  marks.flatMap((k) => {
    if (allInside(k.points, boxes)) return [k];
    const pts = k.closed ? [...k.points, k.points[0] as Vec2] : k.points;
    return pts.slice(1).flatMap((b, i) =>
      boxes.flatMap((w) => {
        const s = clipSegment(pts[i] as Vec2, b, w);
        return s ? [{ ...k, points: s, closed: false }] : [];
      }),
    );
  });

/** Obdélníkový průřez zkrácený na rozsah výšky; null = celý mimo. */
export function cropRing(ring: readonly Vec2[], f: SectionFrame): readonly Vec2[] | null {
  const r = f.range;
  if (!r) return ring;
  const ys = ring.map((p) => p.y);
  if (Math.min(...ys) >= r.top || Math.max(...ys) <= r.bottom) return null;
  return ring.map((p) => ({ x: p.x, y: Math.min(r.top, Math.max(r.bottom, p.y)) }));
}
