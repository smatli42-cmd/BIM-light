// Stěna z obrysu (Archicad Geometrie stěny „mnohoúhelníková“, STAV-steny-tvar): libovolný uzavřený obrys
// z úseček a oblouků, jeden materiál. Obrys se ukládá v místních souřadnicích referenční čáry (u po směru
// kreslení od začátku, v na stranu tloušťky), takže ho přesun, otočení, zrcadlení i kopie stěny nesou samy.
// Referenční čára = nejdelší rovná hrana obrysu (obrys leží vlevo, proti směru hodin).
import { add, dist, dot, leftNormal, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import { draftSignedArea, pathPoints, pathSegments } from '../drafting/path.ts';
import type { DraftPath } from '../drafting/types.ts';
import type { Wall, WallOutline, WallSide } from './types.ts';

/** Místní rám stěny: počátek, směr kreslení a normála ke straně tloušťky. */
function frame(path: Path, side: WallSide) {
  const t = norm(sub(path.end, path.start));
  const n = mul(leftNormal(t), side === 'left' ? 1 : -1);
  return { o: path.start, t, n };
}

export const isOutlineWall = (w: Wall): boolean => !!w.outline;

/** Obrys stěny v souřadnicích půdorysu (uzavřená lomená čára s oblouky). */
export function outlineAbsolute(w: Pick<Wall, 'path' | 'side'> & { outline: WallOutline }): DraftPath {
  const f = frame(w.path, w.side);
  // Zrcadlení přehodí stranu: místní obrys je pak zrcadlený, oblouky mění smysl (bulge × −1).
  const flip = w.side === 'right' ? -1 : 1;
  return {
    points: w.outline.points.map((p) => add(add(f.o, mul(f.t, p.x)), mul(f.n, p.y))),
    bulges: w.outline.bulges.map((b) => b * flip),
    closed: true,
  };
}

/** Největší vypouklost úseku obrysu; víc už je kružnice bez kousku a stěna o poloměru kilometrů (RD-101). */
const MAX_BULGE = 1000;
export const OUTLINE_ARC_ERROR = 'Obrys stěny: oblouk je skoro celá kružnice (bulge nejvýš 1000)';
export const tooRoundOutline = (bulges: readonly number[]): boolean =>
  bulges.some((b) => Math.abs(b) > MAX_BULGE);

/** Obrys jako mnohoúhelník proti směru hodin (oblouky rozložené na tětivy). */
export function outlinePolygon(w: Wall): Vec2[] {
  if (!w.outline) return [];
  const pts = pathPoints(outlineAbsolute({ ...w, outline: w.outline }));
  let a = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    a += p.x * q.y - q.x * p.y;
  });
  return a >= 0 ? pts : pts.reverse();
}

/** Obrys proti směru hodin (otočí body i smysl oblouků). */
export function ccwOutline(p: DraftPath): DraftPath {
  if (draftSignedArea(p) >= 0) return { ...p, closed: true };
  const n = p.points.length;
  const points = [...p.points].reverse();
  // Úsek i nového pořadí = úsek n − 2 − i původního (u uzavřené i poslední → první), obrácený smysl.
  const bulges = points.map((_, i) => -(p.bulges[(2 * n - 2 - i) % n] ?? 0));
  return { points, bulges, closed: true };
}

/** Referenční čára obrysu: nejdelší rovná hrana (bez rovné hrany tětiva prvního oblouku). */
export function outlineReferencePath(p: DraftPath): Path {
  const segs = pathSegments({ ...p, closed: true });
  const straight = segs.filter((s) => s.kind === 'line');
  const pool = straight.length ? straight : segs;
  const best = pool.reduce((a, b) => (dist(b.start, b.end) > dist(a.start, a.end) ? b : a));
  return { kind: 'line', start: best.start, end: best.end };
}

/** Obrys v místních souřadnicích referenční čáry (strana tloušťky vlevo). */
export function outlineToLocal(p: DraftPath, path: Path): WallOutline {
  const f = frame(path, 'left');
  return {
    points: p.points.map((q) => {
      const v = sub(q, f.o);
      return { x: dot(v, f.t), y: dot(v, f.n) };
    }),
    bulges: [...p.bulges],
  };
}
