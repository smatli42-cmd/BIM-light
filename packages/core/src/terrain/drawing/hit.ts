// Terén pod kurzorem ve výkrese: nakreslená vrstevnice, čára terénu v řezu nebo u paty fasády.
import type { Primitive } from '../../drawing/primitives.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { TERRAIN_ROLE } from './look.ts';

const LINES: ReadonlySet<string> = new Set([
  TERRAIN_ROLE.contour,
  TERRAIN_ROLE.contourMajor,
  TERRAIN_ROLE.line,
  TERRAIN_ROLE.through,
]);

const near = (a: Vec2, b: Vec2, p: Vec2, tol: number): boolean => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const n = dx * dx + dy * dy;
  const t = n ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n)) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) <= tol;
};

/** Leží bod do `tol` mm na čáře terénu téhle kresby? `terrainId` = terén projektu (situace má čáry jiné). */
export const terrainLineAt = (
  primitives: readonly Primitive[],
  terrainId: string,
  p: Vec2,
  tol: number,
): boolean =>
  primitives.some(
    (x) =>
      x.kind === 'line' &&
      x.source.elementId === terrainId &&
      LINES.has(x.source.role) &&
      x.points.some((b, i) => i > 0 && near(x.points[i - 1] as Vec2, b, p, tol)),
  );
