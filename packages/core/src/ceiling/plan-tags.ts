// Rámeček s výškou úrovně v pohledu na strop (návrh podhledů kap. 5, maketa): místo pro něj v ploše úrovně. Pás ho má
// v horním pravém rameni, ostrůvek u horního okraje, sníženina u spodního, základní úroveň vpravo dole. Prostředkem
// vede řez podhledem, proto rámečky nejsou v ose.
import type { PlanePolygon } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { boxOf } from './level-box.ts';
import { insidePolys, ringsOf } from './segments.ts';
import type { CeilingLevelKind } from './types.ts';

/** Kde v opsaném obdélníku úrovně se místo hledá (0–1 zleva a shora). */
const WANTED: Readonly<Record<CeilingLevelKind | 'base', Vec2>> = {
  base: { x: 0.7, y: 0.7 },
  band: { x: 0.75, y: 0 },
  island: { x: 0.28, y: 0.22 },
  drop: { x: 0.28, y: 0.88 },
  raise: { x: 0.28, y: 0.88 },
};
/** Nejvíc zkoušených míst na šířku a výšku. */
const STEPS = 48;

/** Střed rámečku `w` × `h` (mm modelu) v ploše úrovně, mimo zařízení `avoid`, když to jde; null = nevejde se nikam. */
export function tagPlace(
  polygons: readonly PlanePolygon[],
  kind: CeilingLevelKind | 'base',
  w: number,
  h: number,
  avoid: readonly (readonly Vec2[])[] = [],
): Vec2 | null {
  const pts = ringsOf(polygons).flat();
  if (!pts.length) return null;
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (x1 - x0 < w || y1 - y0 < h) return null;
  const want = {
    x: x0 + (x1 - x0) * WANTED[kind].x,
    y: Math.min(y1 - h / 2, Math.max(y0 + h / 2, y1 - (y1 - y0) * WANTED[kind].y)),
  };
  const fits = (c: Vec2) =>
    [-0.5, 0, 0.5].every((i) =>
      [-0.5, 0, 0.5].every((j) => insidePolys({ x: c.x + w * i, y: c.y + h * j }, polygons)),
    );
  const grid = (a: number, b: number, from: number) => {
    const step = Math.max((b - a) / STEPS, h / 4);
    const n = Math.ceil((b - a) / step);
    return Array.from({ length: 2 * n + 1 }, (_, i) => from + (i - n) * step).filter((v) => v >= a && v <= b);
  };
  const rows = grid(y0 + h / 2, y1 - h / 2, want.y);
  const boxes = avoid.filter((r) => r.length).map(boxOf);
  const free = (c: Vec2) =>
    boxes.every((b) => b.x0 > c.x + w / 2 || b.x1 < c.x - w / 2 || b.y0 > c.y + h / 2 || b.y1 < c.y - h / 2);
  const spots = grid(x0 + w / 2, x1 - w / 2, want.x)
    .flatMap((x) => rows.map((y): Vec2 => ({ x, y })))
    .sort((p, q) => dist(p, want) - dist(q, want));
  return (boxes.length ? spots.find((c) => free(c) && fits(c)) : undefined) ?? spots.find(fits) ?? null;
}
