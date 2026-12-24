// Pomůcky editoru půdorysné značky typu (STAV-predmety P2 4, Rozhodl Code 9): přichycení na mřížku 10 mm
// a na body značky, oblouk třemi body, dokončení rozkresleného tvaru a výběr tvaru klikem. Čistá geometrie
// v soustavě značky (mm); okno editoru jen volá tyto funkce a příkaz itemType.setSymbol.
import type { Vec2 } from '../geometry/index.ts';
import { flatten } from './symbol.ts';
import type { SymbolLineRole, SymbolShape } from './types.ts';

export const SYMBOL_GRID = 10;
export type SymbolTool = 'select' | 'line' | 'rect' | 'arc' | 'fill';

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Body značky, na které se přichytává (vrcholy čar a výplní, středy a konce oblouků). */
function snapPoints(shapes: readonly SymbolShape[]): Vec2[] {
  return shapes.flatMap((s) => {
    if (s.kind === 'fill') return [s.points, ...(s.holes ?? [])].flat();
    if (s.kind !== 'arc') return [...s.points];
    const [a, , b] = [0, 0.5, 1].map((t) => {
      const ang = ((s.from + (s.to - s.from) * t) * Math.PI) / 180;
      return { x: s.center.x + s.r * Math.cos(ang), y: s.center.y + s.r * Math.sin(ang) };
    });
    return [s.center, a as Vec2, b as Vec2];
  });
}

/**
 * Bod přichycený na nejbližší bod značky nebo roh podkladu `guides` (do `tol` mm), pak na hranu podkladu,
 * jinak na mřížku 10 mm.
 */
export function snapSymbolPoint(
  p: Vec2,
  shapes: readonly SymbolShape[],
  tol: number,
  guides: readonly (readonly Vec2[])[] = [],
): Vec2 {
  let best: Vec2 | null = null;
  for (const q of [...snapPoints(shapes), ...guides.flat()])
    if (dist(p, q) <= tol && (!best || dist(p, q) < dist(p, best))) best = q;
  if (best) return best;
  const onEdge = nearestOnRings(p, guides);
  // Zaokrouhlit šum dělení (43.00000000000001), ať se do značky neukládají „skoro celá“ čísla.
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  if (onEdge && dist(p, onEdge) <= tol) return { x: r(onEdge.x), y: r(onEdge.y) };
  return { x: Math.round(p.x / SYMBOL_GRID) * SYMBOL_GRID, y: Math.round(p.y / SYMBOL_GRID) * SYMBOL_GRID };
}

/** Nejbližší bod na hranách uzavřených obrysů; null = žádné. */
function nearestOnRings(p: Vec2, rings: readonly (readonly Vec2[])[]): Vec2 | null {
  let best: Vec2 | null = null;
  for (const r of rings)
    r.forEach((a, i) => {
      const q = closest(p, a, r[(i + 1) % r.length] as Vec2);
      if (!best || dist(p, q) < dist(p, best)) best = q;
    });
  return best;
}

/** Oblouk ze tří bodů (začátek, bod na oblouku, konec); null = body na přímce. */
export function arcThrough(a: Vec2, m: Vec2, b: Vec2, role: SymbolLineRole): SymbolShape | null {
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
  if (Math.abs(d) < 1e-9) return null;
  const sq = (p: Vec2) => p.x * p.x + p.y * p.y;
  const c = {
    x: (sq(a) * (m.y - b.y) + sq(m) * (b.y - a.y) + sq(b) * (a.y - m.y)) / d,
    y: (sq(a) * (b.x - m.x) + sq(m) * (a.x - b.x) + sq(b) * (m.x - a.x)) / d,
  };
  const ang = (p: Vec2) => (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
  const norm = (x: number) => ((x % 360) + 360) % 360;
  const [fa, fm, fb] = [ang(a), ang(m), ang(b)];
  // Proti směru hodin z a do b; leží-li m mimo tento směr, jde oblouk opačně.
  const ccw = norm(fm - fa) <= norm(fb - fa);
  const to = ccw ? fa + norm(fb - fa) : fa - norm(fa - fb);
  return { kind: 'arc', center: c, r: dist(a, c), from: fa, to, role };
}

/** Kolik bodů nástroj potřebuje (0 = libovolně, dokončí Enter / dvojklik). */
export const pointsNeeded = (tool: SymbolTool): number => (tool === 'rect' ? 2 : tool === 'arc' ? 3 : 0);

/** Tvar z rozkreslených bodů; null = bodů je málo nebo nejdou spojit. */
export function finishDraft(
  tool: SymbolTool,
  raw: readonly Vec2[],
  role: SymbolLineRole,
): SymbolShape | null {
  // Dvojklik dá poslední bod dvakrát – stejné body za sebou se sloučí.
  const pts = raw.filter((p, i) => i === 0 || dist(p, raw[i - 1] as Vec2) > 1e-6);
  const [a, b, c] = pts;
  if (tool === 'rect' && a && b && a.x !== b.x && a.y !== b.y) {
    const points = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
    return { kind: 'line', points, closed: true, role };
  }
  if (tool === 'arc' && a && b && c) return arcThrough(a, b, c, role);
  if (tool === 'fill' && pts.length >= 3) return { kind: 'fill', points: [...pts] };
  if (tool === 'line' && pts.length >= 2) {
    const closed = pts.length >= 3 && dist(pts[0] as Vec2, pts[pts.length - 1] as Vec2) < 1e-6;
    return { kind: 'line', points: closed ? pts.slice(0, -1) : [...pts], closed, role };
  }
  return null;
}

/** Nejbližší bod úsečky a–b k bodu p. */
function closest(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const segDist = (p: Vec2, a: Vec2, b: Vec2): number => dist(p, closest(p, a, b));

function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i] as Vec2, poly[j] as Vec2];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Index tvaru pod bodem (čára do `tol` mm, výplň uvnitř); poslední nakreslený má přednost; −1 = nic. */
export function pickSymbolShape(shapes: readonly SymbolShape[], p: Vec2, tol: number): number {
  const flat = flatten(shapes);
  for (let i = flat.length - 1; i >= 0; i--) {
    const f = flat[i];
    if (!f) continue;
    const pts = f.kind === 'line' && f.closed ? [...f.points, f.points[0] as Vec2] : f.points;
    if (pts.some((q, k) => k > 0 && segDist(p, pts[k - 1] as Vec2, q) <= tol)) return i;
    if (f.kind === 'fill' && inside(p, f.points) && !f.holes?.some((h) => inside(p, h))) return i;
  }
  return -1;
}
