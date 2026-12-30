// Ořez okna na výkres řezu: okno v pohledu se kreslí jen v šířce úseků čáry řezu, které ho vidí (v pásmu od
// roviny úseku do hloubky pohledu), a okno v řezu i v pohledu jen v rozsahu výšky – stejně jako jeho stěna
// (section/projection.ts, cropToRange). Revize 2026-12-24 RV-34.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { FramePoint } from '../section/front.ts';
import type { ViewMark } from './view-marks.ts';

export interface ViewBox {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

const BIG = 1e7;

/** Pod tímto zkrácením šířky (asi 3°) je okno k pohledu bokem a nekreslí se. */
export const EDGE_ON = 0.05;

/** Vodorovná úsečka okna ve výkrese: od jednoho ostění k druhému (u po výkrese, d hloubka od počátku). */
export type DepthLine = readonly [FramePoint, FramePoint];

/** Rozsah u, kde je lineární hodnota (`ga` v místě a.u, `gb` v místě b.u) nezáporná; null = nikde na úsečce. */
function positiveSpan([a, b]: DepthLine, ga: number, gb: number): [number, number] | null {
  if (ga >= 0 && gb >= 0) return [-BIG, BIG];
  if (ga < 0 && gb < 0) return null;
  const u = a.u + ((b.u - a.u) * ga) / (ga - gb);
  return (ga >= 0 ? a.u : b.u) < u ? [-BIG, u] : [u, BIG];
}

/**
 * Části výkresu, kde je okno vidět, a hloubka jeho středu za rovinou úseku. `near` = bližší líc rámu (musí být za
 * rovinou), `face` = líc stěny na téže straně: dokud ho hloubka pohledu zachytí, je v něm otvor, a tedy i okno.
 * Okno v šikmé stěně zasahuje do pohledu třeba jen částí šířky.
 */
export function viewBoxes(
  f: SectionFrame,
  near: DepthLine,
  face: DepthLine,
): { boxes: ViewBox[]; depth: number } | null {
  const seen = f.parts.flatMap((p) => {
    const front = positiveSpan(near, near[0].d - p.d0, near[1].d - p.d0);
    const far = p.d0 + f.depth;
    const back = positiveSpan(face, far - face[0].d, far - face[1].d);
    if (!front || !back) return [];
    const [u0, u1] = [Math.max(p.u0, front[0], back[0]), Math.min(p.u1, front[1], back[1])];
    return u1 > u0 ? [{ u0, u1, d0: p.d0 }] : [];
  });
  const [first] = seen;
  if (!first) return null;
  const [z0, z1] = f.range ? [f.range.bottom, f.range.top] : [-BIG, BIG];
  const boxes: ViewBox[] = [];
  for (const p of [...seen].sort((a, b) => a.u0 - b.u0)) {
    const last = boxes.at(-1);
    if (last && p.u0 <= last.u1 + 1e-3) boxes[boxes.length - 1] = { ...last, u1: Math.max(last.u1, p.u1) };
    else boxes.push({ u0: p.u0, u1: p.u1, z0, z1 });
  }
  const mid = { u: (near[0].u + near[1].u) / 2, d: (near[0].d + near[1].d) / 2 };
  const own = seen.find((p) => mid.u >= p.u0 && mid.u <= p.u1) ?? first;
  return { boxes, depth: mid.d - own.d0 };
}

/** Leží body celé v jedné části výkresu (nic se neořezává)? */
export const allInside = (pts: readonly Vec2[], boxes: readonly ViewBox[]): boolean =>
  boxes.some((b) =>
    pts.every((p) => p.x >= b.u0 - 0.5 && p.x <= b.u1 + 0.5 && p.y >= b.z0 - 0.5 && p.y <= b.z1 + 0.5),
  );

/** Celý výkres: šířka čáry řezu a rozsah výšky (u pohledu shora výška na výkrese není, neomezuje se). */
export const sheetBox = (f: SectionFrame): ViewBox => ({
  u0: 0,
  u1: f.length,
  z0: f.turn === undefined ? (f.range?.bottom ?? -BIG) : -BIG,
  z1: f.turn === undefined ? (f.range?.top ?? BIG) : BIG,
});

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

/** Značky (okna, nábytku) oříznuté na výkres: z uzavřené značky zbydou jednotlivé úsečky. */
export const clipMarks = <T extends Pick<ViewMark, 'points' | 'closed'>>(
  marks: readonly T[],
  boxes: readonly ViewBox[],
): T[] =>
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
