// Profil hrany dílce (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 3): profil z Knihovny 2D › Profily
// tažený po přímé hraně obrysu. Průřez profilu = pás hrany: obal profilu x0…x1 je hloubka pásu (x1 = líc
// hrany, x0 = napojení na desku), y0…y1 tloušťka desky – jiná tloušťka profil protáhne (body nad středem
// se posunou, jako řídicí kóta profilu). Deska se u hrany zkrátí o hloubku pásu; v rohu dvou profilovaných
// hran pokos, u neprofilované sousední hrany konec pásu po ní (STAV-nabytek-atyp A3b Rozhodl Code 4–5).
import { convexOf } from '../cutout/plate.ts';
import { contourBox, ringPolygon } from '../profile/contour.ts';
import { profileContour } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardOutlineEdges, type OutlineEdge } from './board-edges.ts';
import type { Board } from './types.ts';

const EPS = 1e-6;

/** Průřez pásu hrany (s = hloubka od líce hrany, w = výška přes tloušťku) protažený na tloušťku t. */
export function edgeSection(p: ProfileDef, t: number): { s: number; w: number }[] | null {
  const c = profileContour(p);
  if (c.points.length < 3) return null;
  const k = contourBox(c);
  const mid = (k.y0 + k.y1) / 2;
  const dh = t - (k.y1 - k.y0);
  const ring = ringPolygon(c);
  const up = ring.filter((q) => q.y > mid + EPS).map((q) => q.y - k.y0 + dh);
  const down = ring.filter((q) => q.y <= mid + EPS).map((q) => q.y - k.y0);
  // Tenčí deska než polovina profilu by tvar převrátila.
  if (up.length && down.length && Math.min(...up) < Math.max(...down) - EPS) return null;
  return ring.map((q) => ({ s: k.x1 - q.x, w: q.y - k.y0 + (q.y > mid + EPS ? dh : 0) }));
}

/** Hloubka pásu hrany (obalová šířka profilu). */
export const edgeDepth = (p: ProfileDef): number => {
  const k = contourBox(profileContour(p));
  return k.x1 - k.x0;
};

const unit = (a: Vec2, b: Vec2): Vec2 => {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
};
const rot = (v: Vec2, f: number): Vec2 => ({
  x: v.x * Math.cos(f) - v.y * Math.sin(f),
  y: v.x * Math.sin(f) + v.y * Math.cos(f),
});
const leftN = (d: Vec2): Vec2 => ({ x: -d.y, y: d.x });
const dotv = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
const crossv = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x;

/** Směr hrany v jejím počátku (`end` = v konci); oblouk = tečna. */
function tangent(e: OutlineEdge, end: boolean): Vec2 {
  const d = unit(e.a, e.b);
  if (!e.bulge) return d;
  const sweep = 4 * Math.atan(e.bulge);
  return rot(d, end ? sweep / 2 : -sweep / 2);
}

/**
 * Posun podél hrany v hloubce s na konci pásu: k · s. Sousední hrana s profilem = pokos k průsečíku vnitřních hran
 * obou pásů (`ratio` = hloubka sousedního pásu / tohoto; stejné hloubky = půlka úhlu), null = konec po hraně.
 */
function endFactor(d: Vec2, other: OutlineEdge, otherEnd: boolean, ratio: number | null): number {
  const n = leftN(d);
  const t = tangent(other, otherEnd);
  if (ratio !== null) {
    const np = leftN(t);
    const den = dotv(d, np);
    return Math.abs(den) < EPS ? 0 : (ratio - dotv(n, np)) / den;
  }
  const den = crossv(t, d);
  return Math.abs(den) < EPS ? 0 : -crossv(t, n) / den;
}

/** Pás profilu na jedné hraně: oblast v rovině dílce a konvexní kusy průřezu s konci (rovina dílce, w). */
export interface EdgeStrip {
  readonly edge: number;
  readonly profileId: string;
  readonly quad: Vec2[];
  readonly pieces: { start: { p: Vec2; w: number }[]; end: { p: Vec2; w: number }[] }[];
}

/** Pásy profilů hran dílce; hrana s chybou (oblouk, tenká deska, krátká hrana) se vynechá. */
export function edgeStrips(m: Model, b: Board): EdgeStrip[] {
  const map = b.edgeProfiles ?? {};
  const edges = boardOutlineEdges(b);
  const n = edges.length;
  /** Hloubka profilu hrany; null = hrana bez profilu nebo oblouk. */
  const depthAt = (i: number) => {
    const e = edges[(i + n) % n] as OutlineEdge;
    const p = m.profiles[map[String(e.index)] ?? ''];
    return !e.bulge && p ? edgeDepth(p) : null;
  };
  return Object.entries(map).flatMap(([k, id]) => {
    const i = Number(k);
    const e = edges[i];
    const p = m.profiles[id];
    if (!e || !p || e.bulge) return [];
    const strip = stripOf(
      e,
      p,
      b.thickness,
      edges[(i - 1 + n) % n] as OutlineEdge,
      edges[(i + 1) % n] as OutlineEdge,
      [depthAt(i - 1), depthAt(i + 1)],
    );
    return strip ? [{ ...strip, edge: i, profileId: id }] : [];
  });
}

function stripOf(
  e: OutlineEdge,
  p: ProfileDef,
  t: number,
  prev: OutlineEdge,
  next: OutlineEdge,
  beside: readonly [number | null, number | null],
): Omit<EdgeStrip, 'edge' | 'profileId'> | null {
  const sec = edgeSection(p, t);
  const depth = edgeDepth(p);
  if (!sec || !(depth > 0)) return null;
  const d = unit(e.a, e.b);
  const nIn = leftN(d);
  const [ks, ke] = [
    endFactor(d, prev, true, beside[0] && beside[0] / depth),
    endFactor(d, next, false, beside[1] && beside[1] / depth),
  ];
  if (e.length + (ke - ks) * depth < 1) return null;
  const at = (base: Vec2, s: number, k: number): Vec2 => ({
    x: base.x + nIn.x * s + d.x * k * s,
    y: base.y + nIn.y * s + d.y * k * s,
  });
  const quad = [e.a, e.b, at(e.b, depth, ke), at(e.a, depth, ks)];
  const pieces = convexOf(sec.map((q) => ({ x: q.s, y: q.w }))).map((poly) => ({
    start: poly.map((q) => ({ p: at(e.a, q.x, ks), w: q.y })),
    end: poly.map((q) => ({ p: at(e.b, q.x, ke), w: q.y })),
  }));
  return { quad, pieces };
}

/** Popis profilů hran pro výpis: „hrana: R3 (přední)“; profil „Hrana R3“ se píše bez slova Hrana. */
export function edgeProfileNote(m: Model, b: Board): string {
  const map = b.edgeProfiles ?? {};
  const edges = boardOutlineEdges(b);
  const by = new Map<string, string[]>();
  for (const [k, id] of Object.entries(map)) {
    const p = m.profiles[id];
    const e = edges[Number(k)];
    if (!p || !e) continue;
    const name = p.name.replace(/^hrana\s+/i, '');
    by.set(name, [...(by.get(name) ?? []), e.name]);
  }
  return [...by].map(([name, where]) => `hrana: ${name} (${where.join(', ')})`).join('; ');
}
