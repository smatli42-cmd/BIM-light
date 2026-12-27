// Profil hrany dílce (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 3): profil z Knihovny 2D › Profily
// tažený po hraně obrysu, i po oblém rohu. Průřez profilu = pás hrany: obal profilu x0…x1 je hloubka pásu (x1 = líc
// hrany, x0 = napojení na desku), y0…y1 tloušťka desky – jiná tloušťka profil protáhne (body nad středem
// se posunou, jako řídicí kóta profilu). Deska se u hrany zkrátí o hloubku pásu; v rohu dvou profilovaných
// hran pokos, u neprofilované sousední hrany konec pásu po ní (STAV-nabytek-atyp A3b Rozhodl Code 4–5).
import { convexOf } from '../cutout/plate.ts';
import { contourBox, ringPolygon } from '../profile/contour.ts';
import { profileContour } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { pathPoints } from '../drafting/path.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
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
export function edgeTangent(e: OutlineEdge, end: boolean): Vec2 {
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
  const t = edgeTangent(other, otherEnd);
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
  readonly pieces: StripPiece[];
}

interface StripPiece {
  readonly start: { p: Vec2; w: number }[];
  readonly end: { p: Vec2; w: number }[];
}

/** Pásy profilů hran dílce (oblouk po úsecích); hrana s chybou (tenká deska, krátká hrana, malý poloměr) se vynechá. */
export function edgeStrips(m: Model, b: Board): EdgeStrip[] {
  const map = b.edgeProfiles ?? {};
  const edges = boardOutlineEdges(b);
  const n = edges.length;
  /** Hloubka profilu hrany; null = hrana bez profilu. */
  const depthAt = (i: number) => {
    const e = edges[(i + n) % n] as OutlineEdge;
    const p = m.profiles[map[String(e.index)] ?? ''];
    return p ? edgeDepth(p) : null;
  };
  return Object.entries(map).flatMap(([k, id]) => {
    const i = Number(k);
    const e = edges[i];
    const p = m.profiles[id];
    if (!e || !p) return [];
    const strips = (e.bulge ? arcStrips : straightStrip)(
      e,
      p,
      b.thickness,
      edges[(i - 1 + n) % n] as OutlineEdge,
      edges[(i + 1) % n] as OutlineEdge,
      [depthAt(i - 1), depthAt(i + 1)],
    );
    return strips.map((x) => ({ ...x, edge: i, profileId: id }));
  });
}

type Strip = Omit<EdgeStrip, 'edge' | 'profileId'>;
type StripOf = (
  e: OutlineEdge,
  p: ProfileDef,
  t: number,
  prev: OutlineEdge,
  next: OutlineEdge,
  beside: readonly [number | null, number | null],
) => Strip[];

/** Konec pásu: bod na líci hrany a posun dovnitř desky v hloubce s. */
type End = (s: number) => Vec2;

/** Pás mezi dvěma konci: oblast v rovině dílce a konvexní kusy průřezu. */
const stripBetween = (sec: readonly { s: number; w: number }[], depth: number, a: End, b: End): Strip => ({
  quad: [a(0), b(0), b(depth), a(depth)],
  pieces: convexOf(sec.map((q) => ({ x: q.s, y: q.w }))).map((poly) => ({
    start: poly.map((q) => ({ p: a(q.x), w: q.y })),
    end: poly.map((q) => ({ p: b(q.x), w: q.y })),
  })),
});

const endAt =
  (base: Vec2, n: Vec2, d: Vec2, k: number): End =>
  (s) => ({ x: base.x + n.x * s + d.x * k * s, y: base.y + n.y * s + d.y * k * s });

const straightStrip: StripOf = (e, p, t, prev, next, beside) => {
  const sec = edgeSection(p, t);
  const depth = edgeDepth(p);
  if (!sec || !(depth > 0)) return [];
  const d = unit(e.a, e.b);
  const n = leftN(d);
  const [ks, ke] = [
    endFactor(d, prev, true, beside[0] && beside[0] / depth),
    endFactor(d, next, false, beside[1] && beside[1] / depth),
  ];
  if (e.length + (ke - ks) * depth < 1) return [];
  return [stripBetween(sec, depth, endAt(e.a, n, d, ks), endAt(e.b, n, d, ke))];
};

/**
 * Oblý roh: pás po úsecích, na které se oblouk rozkládá i v obrysu desky (žádné mezery ani přesahy). Vnější oblouk
 * musí mít větší poloměr než hloubka pásu. Hladké napojení na rovnou hranu končí kolmo, ostrý roh pokosem.
 */
const arcStrips: StripOf = (e, p, t, prev, next, beside) => {
  const sec = edgeSection(p, t);
  const depth = edgeDepth(p);
  const r = e.length / (4 * Math.atan(Math.abs(e.bulge)));
  if (!sec || !(depth > 0) || (e.bulge > 0 && r <= depth + 0.5)) return [];
  const pts = pathPoints({ points: [e.a, e.b], bulges: [e.bulge], closed: false });
  const [t0, t1] = [edgeTangent(e, false), edgeTangent(e, true)];
  const toCenter = Math.sign(e.bulge) * r;
  const center = { x: e.a.x + leftN(t0).x * toCenter, y: e.a.y + leftN(t0).y * toCenter };
  const step = dist(pts[0] as Vec2, pts[1] as Vec2);
  // Pokos delší než úsek by pás překlopil – pak skončí kolmo.
  const own = (k: number) => (Math.abs(k) * depth < step ? k : 0);
  const ks = own(endFactor(t0, prev, true, beside[0] && beside[0] / depth));
  const ke = own(endFactor(t1, next, false, beside[1] && beside[1] / depth));
  const last = pts.length - 1;
  const ends = pts.map((q, i) => {
    const n = { x: (center.x - q.x) / toCenter, y: (center.y - q.y) / toCenter };
    return endAt(q, n, i === last ? t1 : t0, i === 0 ? ks : i === last ? ke : 0);
  });
  return ends.slice(1).map((b, i) => stripBetween(sec, depth, ends[i] as End, b));
};
