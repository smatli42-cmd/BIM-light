// Rozměry úrovně a její odstupy od stěn (maketa podhledů: Rozměry, Od stěn): opsaný obdélník tvaru a vzdálenost jeho
// stran k okraji podhledu. Odstup se měří od středu strany kolmo, takže platí i v místnosti do L.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { edgesOf, ringsOf } from './segments.ts';

export interface LevelBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export const LEVEL_SIDES = ['left', 'right', 'top', 'bottom'] as const;
export type LevelSide = (typeof LEVEL_SIDES)[number];
/** Odstupy stran od stěn (mm); záporný = úroveň přesahuje přes okraj podhledu. */
export type LevelGaps = Readonly<Record<LevelSide, number>>;

export const boxOf = (pts: readonly Vec2[]): LevelBox => ({
  x0: Math.min(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  y1: Math.max(...pts.map((p) => p.y)),
});

export const levelBoxCenter = (b: LevelBox): Vec2 => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

export const boxPoints = (b: LevelBox): Vec2[] => [
  { x: b.x0, y: b.y0 },
  { x: b.x1, y: b.y0 },
  { x: b.x1, y: b.y1 },
  { x: b.x0, y: b.y1 },
];

const swap = (p: Vec2): Vec2 => ({ x: p.y, y: p.x });

/** Kde okraj podhledu protíná vodorovnou přímku ve výšce `y` (x vzestupně). */
function crossings(plan: readonly PlanePolygon[], y: number, turned: boolean): number[] {
  const rings = ringsOf(plan).map((r) => (turned ? r.map(swap) : r));
  return rings
    .flatMap(edgesOf)
    .flatMap(([a, b]) => (a.y > y === b.y > y ? [] : [a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)]))
    .sort((p, q) => p - q);
}

/** Nejbližší dvojice okrajů kolem úseku `lo`–`hi`. */
function around(xs: readonly number[], lo: number, hi: number, all: readonly [number, number]) {
  const mid = (lo + hi) / 2;
  return [
    Math.max(...xs.filter((x) => x <= mid), xs.length ? -Infinity : all[0]),
    Math.min(...xs.filter((x) => x > mid), xs.length ? Infinity : all[1]),
  ].map((v, i) => (Number.isFinite(v) ? v : (all[i] as number))) as [number, number];
}

/** Okraje podhledu vlevo, vpravo, dole a nahoře od obdélníku (souřadnice v mm). */
export function wallsAround(plan: readonly PlanePolygon[], b: LevelBox): LevelBox {
  const all = boxOf(plan.flatMap((p) => p.outer));
  const xs = crossings(plan, (b.y0 + b.y1) / 2, false);
  const ys = crossings(plan, (b.x0 + b.x1) / 2, true);
  const [x0, x1] = around(xs, b.x0, b.x1, [all.x0, all.x1]);
  const [y0, y1] = around(ys, b.y0, b.y1, [all.y0, all.y1]);
  return { x0, y0, x1, y1 };
}

export function levelGaps(plan: readonly PlanePolygon[], b: LevelBox): LevelGaps {
  const w = wallsAround(plan, b);
  return { left: b.x0 - w.x0, right: w.x1 - b.x1, top: w.y1 - b.y1, bottom: b.y0 - w.y0 };
}

/** Tvar roztažený z opsaného obdélníku `from` do `to`. */
export function fitted(pts: readonly Vec2[], from: LevelBox, to: LevelBox): Vec2[] {
  const [kx, ky] = [(to.x1 - to.x0) / (from.x1 - from.x0), (to.y1 - to.y0) / (from.y1 - from.y0)];
  return pts.map((p) => ({ x: to.x0 + (p.x - from.x0) * kx, y: to.y0 + (p.y - from.y0) * ky }));
}
