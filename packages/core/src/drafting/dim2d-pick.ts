// Kóta 2D podle toho, na co se kliklo (standard ručního kreslení 2.20, AutoCAD DIM, Revit): chycený úchyt nebo
// střed úseku = bod, klik jinam na čáru = celá čára (úsek). Dvě rovnoběžné čáry měří kolmou vzdálenost.
import { carrierOf, dist, nearestOnPath, projectOnCarrier, type Path, type Vec2 } from '../geometry/index.ts';
import { shapeSegments } from './path.ts';
import { shapeVertices } from './transform.ts';
import type { DraftItem } from './types.ts';

/** Úchyt nebo střed úseku do této vzdálenosti (mm) = bod, ne čára. */
const SAME = 0.01;
/** Rovnoběžné čáry: odchylka směrů do 0,5°. */
const PARALLEL = Math.sin((0.5 * Math.PI) / 180);

const mid = (s: Path): Vec2 =>
  s.kind === 'line'
    ? { x: (s.start.x + s.end.x) / 2, y: (s.start.y + s.end.y) / 2 }
    : nearestOnPath(s, { x: (s.start.x + s.end.x) / 2, y: (s.start.y + s.end.y) / 2 }).point;

/** Úsek, na který se kliklo jako na čáru (index a úsek); null = klik na úchyt nebo střed úseku, nebo mimo. */
export function pickedEdge(d: DraftItem, p: Vec2): { edge: number; seg: Path } | null {
  if (d.shape.kind === 'dim' || d.shape.kind === 'text') return null;
  if (shapeVertices(d.shape).some((q) => dist(q, p) < SAME)) return null;
  const segs = shapeSegments(d.shape);
  let best = -1;
  let bestD = Infinity;
  segs.forEach((s, i) => {
    const h = nearestOnPath(s, p).distance;
    if (h < bestD) [best, bestD] = [i, h];
  });
  const seg = segs[best];
  if (!seg || dist(mid(seg), p) < SAME) return null;
  return { edge: best, seg };
}

/** Je úsek rovná čára (ne oblouk)? */
export const straight = (s: Path): boolean => s.kind === 'line' || Math.abs(s.bulge) < 1e-9;

/** Jsou dvě rovné čáry rovnoběžné (do 0,5°)? */
export function parallel(a: Path, b: Path): boolean {
  const u = { x: a.end.x - a.start.x, y: a.end.y - a.start.y };
  const v = { x: b.end.x - b.start.x, y: b.end.y - b.start.y };
  const l = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return l > 1e-12 && Math.abs(u.x * v.y - u.y * v.x) / l < PARALLEL;
}

/** Kolmý průmět bodu na přímku úseku. */
export const footOn = (p: Vec2, s: Path): Vec2 => projectOnCarrier(p, carrierOf(s));
