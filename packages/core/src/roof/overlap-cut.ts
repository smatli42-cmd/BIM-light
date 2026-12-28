// Přesah štítu nízko nad sousední nižší rovinou (dům s odskokem, fronta R2812-4): kde je mezi nimi méně místa, než je
// tloušťka skladby, a roviny se nad přesahem neprotnou, přesah se ořízne zdola o krytinu sousední roviny. Okap ani
// horní líc se neposunou. Kde by zbyl klín tenčí než krytina, přesah skončí. Roviny, které se nad přesahem protnou,
// řeší dosednutí v solids.ts (`landing`). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import { gableLine, type RoofBound } from './bounds.ts';
import type { EdgeLine } from './edge-lines.ts';
import { clipSolid } from './holes.ts';
import type { RoofGeometry, RoofPlane } from './planes.ts';
import type { RoofSolid } from './solids.ts';

type Body = Pick<RoofSolid, 'bottom' | 'top'>;
type Cut = Parameters<typeof clipSolid>[2];

/** Výška plochy z = a·x + b·y + c. */
interface Face {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export interface OverlapPair {
  readonly plane: number;
  /** Pás přesahu za lícem štítu a půdorys krytiny sousední roviny. */
  readonly beyond: Cut;
  readonly under: readonly Cut[];
  /** Horní líc krytiny sousední roviny. */
  readonly top: Face;
  /** Kde přesah končí (zbyl by tenčí klín než krytina); null = nikde. */
  readonly end: Cut | null;
}

const flip = (k: Cut): Cut => ({ n: { x: -k.n.x, y: -k.n.y }, c: -k.c });
export const zOf = (f: Face, p: { x: number; y: number }) => f.a * p.x + f.b * p.y + f.c;

/** Plocha rovnoběžná s rovinou střechy; vodorovná u vodorovného podbití. */
function faceOf(p: RoofPlane, pts: readonly Vec3[]): Face {
  const q = pts[0] as Vec3;
  const level = pts.every((v) => Math.abs(v.z - q.z) < 1e-6);
  const [a, b] = level ? [0, 0] : [-p.normal.x / p.normal.z, -p.normal.y / p.normal.z];
  return { a, b, c: q.z - a * q.x - b * q.y };
}

/** Kde plocha `hi` leží nad plochou `lo`; rovnoběžné (stejné sklony): všude, nebo nikde. */
function above(hi: Face, lo: Face): Cut {
  const n = { x: hi.a - lo.a, y: hi.b - lo.b };
  const l = Math.hypot(n.x, n.y);
  if (l < 1e-9) return { n: { x: 0, y: 0 }, c: hi.c >= lo.c ? -1 : 1 };
  return { n: { x: n.x / l, y: n.y / l }, c: (lo.c - hi.c) / l };
}

const area = (b: Body) => {
  const s = b.top.reduce((t, p, i) => {
    const q = b.top[(i + 1) % b.top.length] as Vec3;
    return t + p.x * q.y - q.x * p.y;
  }, 0);
  return Math.abs(s) / 2;
};

/** Část tělesa v polorovině; zbytek pod 1 mm² se zahodí. */
function part(b: Body | null, k: Cut): Body | null {
  const r = b && clipSolid(b.bottom, b.top, k);
  return r && r.bottom.length >= 3 && area(r) > 1 ? r : null;
}

/** Polorovina hran půdorysu krytiny (jen ty, které mají celý půdorys na jedné straně). */
function outlineCuts(top: readonly Vec3[]): Cut[] {
  return top.flatMap((p, i) => {
    const q = top[(i + 1) % top.length] as Vec3;
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l < 1) return [];
    const n = { x: (p.y - q.y) / l, y: (q.x - p.x) / l };
    const c = n.x * p.x + n.y * p.y;
    return top.every((v) => n.x * v.x + n.y * v.y >= c - 0.5) ? [{ n, c }] : [];
  });
}

/** Štít roviny p s přesahem, o který z druhé strany končí nižší rovina. */
export function gablesOver(geo: RoofGeometry, p: RoofPlane): { e: EdgeLine; low: RoofPlane }[] {
  const at = (b: RoofBound, abut: boolean) => (b.kind === 'gable' && !!b.abut === abut ? [b.edge] : []);
  return [...new Set(p.bounds.flatMap((b) => at(b, false)))].flatMap((edge) => {
    const e = gableLine(geo, edge);
    const out = p.polygon.some((v) => e.n.x * v.x + e.n.y * v.y < e.c - e.overhang - 1);
    if (e.overhang < 1 || out) return [];
    return geo.planes
      .filter((q) => q.edge !== p.edge && q.bounds.some((b) => at(b, true).includes(edge)))
      .filter((q) => !p.bounds.some((b) => b.kind === 'plane' && b.overlap && b.plane === q.edge))
      .map((low) => ({ e, low }));
  });
}

export function pairsOf(geo: RoofGeometry, whole: readonly RoofSolid[]): OverlapPair[] {
  const last = Math.max(...whole.map((s) => s.layer));
  const tiles = (plane: number) => whole.find((s) => s.plane === plane && s.layer === last);
  return geo.planes.flatMap((p) =>
    gablesOver(geo, p).flatMap(({ e, low }): OverlapPair[] => {
      const [own, other] = [tiles(p.edge), tiles(low.edge)];
      if (!own || !other) return [];
      const beyond = { n: { x: -e.n.x, y: -e.n.y }, c: -e.c };
      const under = outlineCuts(other.top);
      const top = faceOf(low, other.top);
      const over = under.reduce<Body | null>(part, part(own, beyond));
      const end = above(faceOf(p, own.bottom), top);
      if (!over) return [];
      return [{ plane: p.edge, beyond, under, top, end: part(over, flip(end)) ? end : null }];
    }),
  );
}

/** Kus tělesa nad krytinou: spodek pod ní se zvedne na ni, co je celé pod ní, zmizí. */
function lifted(b: Body, layer: { readonly low: Face; readonly high: Face }, top: Face): Body[] {
  const [clear, some] = [above(layer.low, top), above(layer.high, top)];
  const free = part(b, clear);
  const mid = part(part(b, flip(clear)), some);
  const raise = (p: Vec3, q: Vec3): Vec3 => {
    const [gp, gq] = [p.z - zOf(top, p), q.z - zOf(top, q)];
    if (gp >= 0) return p;
    const t = gq <= 0 ? 1 : gp / (gp - gq);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
  };
  const cut = mid && { bottom: mid.bottom.map((p, i) => raise(p, mid.top[i] as Vec3)), top: mid.top };
  return [...(free ? [free] : []), ...(cut ? [cut] : [])];
}

function cutSolid<T extends RoofSolid>(s: T, pair: OverlapPair, p: RoofPlane): T[] {
  const strip = part(s, pair.beyond);
  const over = pair.under.reduce<Body | null>(part, strip);
  if (!strip || !over) return [s];
  const layer = { low: faceOf(p, s.bottom), high: faceOf(p, s.top) };
  if (!pair.end && over.bottom.every((q) => zOf(layer.low, q) >= zOf(pair.top, q) - 0.01)) return [s];
  const main = part(s, flip(pair.beyond));
  const out: Body[] = main ? [main] : [];
  let rest: Body | null = strip;
  for (const k of pair.under) {
    const beside = part(rest, flip(k));
    if (beside) out.push(beside);
    rest = part(rest, k);
  }
  // Přesah končí jen nad sousední rovinou; vedle ní (za jejím hřebenem, před okapem) pokračuje.
  if (pair.end) rest = part(rest, pair.end);
  if (rest) out.push(...lifted(rest, layer, pair.top));
  return out.map((b) => ({ ...s, bottom: b.bottom, top: b.top }));
}

/** Tělesa střechy s přesahy oříznutými o krytinu nižší roviny; `whole` = celé vrstvy rovin (roofSolids). */
export function cutOverlaps<T extends RoofSolid>(
  geo: RoofGeometry,
  whole: readonly RoofSolid[],
  solids: readonly T[],
): T[] {
  return cutPairs(geo, whole.length ? pairsOf(geo, whole) : [], solids);
}

/** Tělesa rovin (vrstvy, podbití) oříznutá podle spočtených přesahů. */
export function cutPairs<T extends RoofSolid>(
  geo: RoofGeometry,
  pairs: readonly OverlapPair[],
  solids: readonly T[],
): T[] {
  let out = [...solids];
  for (const pair of pairs) {
    const p = geo.planes.find((q) => q.edge === pair.plane) as RoofPlane;
    out = out.flatMap((s) => (s.plane === pair.plane ? cutSolid(s, pair, p) : [s]));
  }
  return out;
}

/** Roviny s přesahem, který se o sousední krytinu ořízl nebo tam skončil (hrany ve 3D). */
export function overlapPlanes(geo: RoofGeometry, whole: readonly RoofSolid[]): ReadonlySet<number> {
  const kept = new Set(cutOverlaps(geo, whole, whole));
  return new Set(whole.flatMap((s) => (kept.has(s) ? [] : [s.plane])));
}
