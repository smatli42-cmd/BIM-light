// Geometrie 2D kresby: každý tvar se rozloží na úseky `Path` (úsečka / oblouk s bulge) – nad nimi pracuje
// kresba, výběr, přichytávání i Prodloužit / Oříznout. Kružnice = dva půloblouky (bulge 1).
import { arcData, tessellate, type Path } from '../geometry/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import { dimLayout } from './dim2d.ts';
import type { DraftPath, DraftShape } from './types.ts';

const polar = (c: Vec2, r: number, a: number): Vec2 => ({
  x: c.x + r * Math.cos(a),
  y: c.y + r * Math.sin(a),
});

/** Úhel oblouku proti směru hodin od `start` do `end` v (0, 2π]. */
export function arcSweep(start: number, end: number): number {
  const s = (end - start) % (2 * Math.PI);
  return s <= 1e-12 ? s + 2 * Math.PI : s;
}

const seg = (start: Vec2, end: Vec2, bulge: number): Path =>
  Math.abs(bulge) > 1e-12 ? { kind: 'arc', start, end, bulge } : { kind: 'line', start, end };

/** Úseky lomené čáry v pořadí (u uzavřené i poslední → první). */
export function pathSegments(p: DraftPath): Path[] {
  const n = p.points.length;
  const count = p.closed ? n : n - 1;
  const out: Path[] = [];
  for (let i = 0; i < count; i++)
    out.push(seg(p.points[i] as Vec2, p.points[(i + 1) % n] as Vec2, p.bulges[i] ?? 0));
  return out;
}

/** Oblouk tvaru jako úsek (bulge = tan(úhel / 4)). */
export function arcSegment(c: Vec2, r: number, a0: number, a1: number): Path {
  const sweep = arcSweep(a0, a1);
  return seg(polar(c, r, a0), polar(c, r, a0 + sweep), Math.tan(sweep / 4));
}

/** Úseky tvaru (šrafa: obrys i ostrůvky). */
export function shapeSegments(s: DraftShape): Path[] {
  switch (s.kind) {
    case 'line':
      return [{ kind: 'line', start: s.a, end: s.b }];
    case 'polyline':
      return pathSegments(s.path);
    case 'arc':
      return [arcSegment(s.center, s.radius, s.start, s.end)];
    case 'circle': {
      const a = polar(s.center, s.radius, 0);
      const b = polar(s.center, s.radius, Math.PI);
      return [seg(a, b, 1), seg(b, a, 1)];
    }
    case 'hatch':
      return [s.boundary, ...s.holes].flatMap(pathSegments);
    // Text nemá čáry (výběr podle rámečku textu, drafting/text.ts); popiska jen odkazovou čáru.
    case 'text':
      return [];
    // Popiska nábytku čáru počítá živě podle obrysu kusu (furniture/tag.ts), uloženou nemá.
    case 'label':
      if (s.link) return [];
      return [s.tip, ...(s.tips ?? [])].map((start) => ({ kind: 'line', start, end: s.elbow }));
    // Kóta 2D (ED4): čáry kóty z uložených bodů (výběr, přichycení); oblasti šrafy ji nepočítají.
    case 'dim':
      return [...(dimLayout(s.dim, s.points)?.lines ?? [])];
  }
}

/** Body lomené čáry po rozložení oblouků (bez opakování společných bodů). */
export function pathPoints(p: DraftPath): Vec2[] {
  const out: Vec2[] = [];
  for (const s of pathSegments(p)) {
    const pts = tessellate(s);
    out.push(...(out.length ? pts.slice(1) : pts));
  }
  if (p.closed && out.length > 1) out.pop();
  return out;
}

/** Body úseků za sebou (pro čáru v kresbě). */
export function segmentsPoints(segs: readonly Path[]): Vec2[] {
  const out: Vec2[] = [];
  for (const s of segs) {
    const pts = tessellate(s);
    out.push(...(out.length ? pts.slice(1) : pts));
  }
  return out;
}

/** Plocha lomené čáry se znaménkem (kladná = proti směru hodin); obloukové úseky přesně (kruhová úseč). */
export function draftSignedArea(p: DraftPath): number {
  const pts = p.points;
  let area = 0;
  pts.forEach((u, i) => {
    const v = pts[(i + 1) % pts.length] as Vec2;
    area += (u.x * v.y - v.x * u.y) / 2;
  });
  for (const s of pathSegments({ ...p, closed: true })) {
    if (s.kind !== 'arc') continue;
    const { radius, sweep } = arcData(s);
    area += (radius ** 2 / 2) * (sweep - Math.sin(sweep));
  }
  return area;
}

/** Plocha šrafy (obrys bez ostrůvků) v mm². */
export function hatchArea(s: Extract<DraftShape, { kind: 'hatch' }>): number {
  const holes = s.holes.reduce((sum, h) => sum + Math.abs(draftSignedArea(h)), 0);
  return Math.max(0, Math.abs(draftSignedArea(s.boundary)) - holes);
}

/** Délka tvaru (obvod) v mm. */
export function shapeLength(s: DraftShape): number {
  return shapeSegments(s).reduce((sum, p) => {
    if (p.kind === 'line') return sum + Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y);
    const a = arcData(p);
    return sum + a.radius * Math.abs(a.sweep);
  }, 0);
}

/** Uzavřený obrys z rovných úseček. */
export const straightRing = (points: readonly Vec2[]): DraftPath => ({
  points,
  bulges: points.map(() => 0),
  closed: true,
});

/** Uzavřený mnohoúhelník s ostrůvky jako jeden obrys „klíčové dírky“ (most k ostrůvku a zpět). */
export function keyholePolygon(boundary: DraftPath, holes: readonly DraftPath[]): Vec2[] {
  const outer = orient(pathPoints(boundary), true);
  let poly = outer;
  for (const h of holes) {
    const inner = orient(pathPoints(h), false);
    if (inner.length < 3 || poly.length < 3) continue;
    const start = poly[0] as Vec2;
    let k = 0;
    inner.forEach((q, i) => {
      const best = inner[k] as Vec2;
      if (Math.hypot(q.x - start.x, q.y - start.y) < Math.hypot(best.x - start.x, best.y - start.y)) k = i;
    });
    const ring = [...inner.slice(k), ...inner.slice(0, k)];
    poly = [start, ...ring, ring[0] as Vec2, ...poly];
  }
  return poly;
}

function orient(pts: Vec2[], ccw: boolean): Vec2[] {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const u = pts[i] as Vec2;
    const v = pts[(i + 1) % pts.length] as Vec2;
    a += u.x * v.y - v.x * u.y;
  }
  return a > 0 === ccw ? pts : [...pts].reverse();
}
