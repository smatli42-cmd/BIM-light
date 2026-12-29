// Přesah štítu nízko nad sousední nižší rovinou (dům s odskokem, fronta R2812-4): kde je mezi nimi méně místa, než je
// tloušťka skladby, a roviny se nad přesahem neprotnou, přesah se ořízne zdola o krytinu sousední roviny. Okap ani
// horní líc se neposunou. Kde by zbyl klín tenčí než krytina, přesah skončí. Roviny, které se nad přesahem protnou,
// řeší dosednutí v solids.ts (`landing`). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { gableLine } from './bounds.ts';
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
  /** Rovina za přesahem pokračuje: konec pruhu přesahu a pokos s nižší rovinou v hřebeni. */
  readonly own: Face;
  readonly strip: { readonly limit: Cut; readonly along: Vec2; readonly ridge: Ridge } | null;
}

/** Kde plocha vrstvy leží nad stejně hlubokou plochou nižší roviny (pokos v ose úhlu). */
type Ridge = (face: Face) => Cut;

const flip = (k: Cut): Cut => ({ n: { x: -k.n.x, y: -k.n.y }, c: -k.c });
export const zOf = (f: Face, p: { x: number; y: number }) => f.a * p.x + f.b * p.y + f.c;

/** Plocha rovnoběžná s rovinou střechy; vodorovná u vodorovného podbití, po dřívějším ořezu líc krytiny pod ní. */
function faceOf(p: RoofPlane, pts: readonly Vec3[], cut: readonly Face[] = []): Face {
  const q = pts[0] as Vec3;
  const level = pts.every((v) => Math.abs(v.z - q.z) < 1e-6);
  const [a, b] = level ? [0, 0] : [-p.normal.x / p.normal.z, -p.normal.y / p.normal.z];
  const own = { a, b, c: q.z - a * q.x - b * q.y };
  const on = (f: Face) => pts.every((v) => Math.abs(zOf(f, v) - v.z) < 0.01);
  return on(own) ? own : (cut.find(on) ?? own);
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

interface GableOver {
  readonly e: EdgeLine;
  readonly low: RoofPlane;
  /** Rovina za přesahem pokračuje (společná zadní rovina): přesah je jen pruh a u hřebene se na `low` napojí. */
  readonly on: boolean;
}

/** Hrany štítů roviny p: vlastní s přesahem, nebo (`abut`) ty, o které jen končí. */
const gablesOf = (p: RoofPlane, abut: boolean) => [
  ...new Set(p.bounds.flatMap((b) => (b.kind === 'gable' && !!b.abut === abut ? [b.edge] : []))),
];

/**
 * Roviny pod přesahem štítu: ty, které o něj končí, a za nimi i roviny u dalšího souběžného štítu, na který přesah
 * dosáhne (prostřední díl užší než přesah, V2-2) – pokud přes něj rovina nemá vlastní přesah.
 */
function planesUnder(geo: RoofGeometry, p: RoofPlane, edge: number): RoofPlane[] {
  const e = gableLine(geo, edge);
  const own = gablesOf(p, false);
  const found = new Set<RoofPlane>();
  const todo = [edge];
  for (const at of todo)
    for (const q of geo.planes) {
      if (q === p || found.has(q) || !gablesOf(q, true).includes(at)) continue;
      found.add(q);
      todo.push(
        ...gablesOf(q, false).filter((k) => {
          const x = gableLine(geo, k);
          const same = e.n.x * x.n.x + e.n.y * x.n.y > 1 - 1e-9;
          return same && x.c < e.c && x.c > e.c - e.overhang && !todo.includes(k) && !own.includes(k);
        }),
      );
    }
  return [...found];
}

/** Štíty roviny p s přesahem a nižší roviny pod ním. */
export function gablesOver(geo: RoofGeometry, p: RoofPlane): GableOver[] {
  return gablesOf(p, false).flatMap((edge) => {
    const e = gableLine(geo, edge);
    if (e.overhang < 1) return [];
    const on = p.polygon.some((v) => e.n.x * v.x + e.n.y * v.y < e.c - e.overhang - 1);
    return planesUnder(geo, p, edge)
      .filter((q) => !p.bounds.some((b) => b.kind === 'plane' && b.overlap && b.plane === q.edge))
      .map((low) => ({ e, low, on }));
  });
}

export function pairsOf(geo: RoofGeometry, whole: readonly RoofSolid[]): OverlapPair[] {
  const last = Math.max(...whole.map((s) => s.layer));
  const tiles = (plane: number) => whole.find((s) => s.plane === plane && s.layer === last);
  return geo.planes.flatMap((p) =>
    gablesOver(geo, p).flatMap(({ e, low, on }): OverlapPair[] => {
      const [own, other] = [tiles(p.edge), tiles(low.edge)];
      if (!own || !other) return [];
      const beyond = { n: { x: -e.n.x, y: -e.n.y }, c: -e.c };
      const under = outlineCuts(other.top);
      const top = faceOf(low, other.top);
      const limit = { n: e.n, c: e.c - e.overhang };
      const over = [...(on ? [limit] : []), ...under].reduce<Body | null>(part, part(own, beyond));
      const end = above(faceOf(p, own.bottom), top);
      if (!over) return [];
      const ownTop = faceOf(p, own.top);
      const ridge: Ridge = (f) => above(f, { ...top, c: top.c - ((ownTop.c - f.c) * p.normal.z) / low.normal.z }); // prettier-ignore
      const strip = on ? { limit, along: e.d, ridge } : null;
      return [
        { plane: p.edge, beyond, under, top, end: part(over, flip(end)) ? end : null, own: ownTop, strip },
      ];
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

/** Bez bodů na přímce (a výběžků bez plochy), které zbudou po ořezu nekonvexní roviny. */
function tidy(b: Body): Body {
  const flat = (ps: readonly Vec3[], i: number) => {
    const [a, p, q] = [ps.at(i - 1), ps[i], ps[(i + 1) % ps.length]] as [Vec3, Vec3, Vec3];
    const l = Math.hypot(q.x - a.x, q.y - a.y);
    return Math.abs((p.x - a.x) * (q.y - a.y) - (p.y - a.y) * (q.x - a.x)) <= 0.01 * l + 1e-9;
  };
  const i = b.top.findIndex((_, k) => b.top.length > 3 && flat(b.top, k) && flat(b.bottom, k));
  if (i < 0) return b;
  const rest = (ps: readonly Vec3[]) => ps.filter((_, k) => k !== i);
  return tidy({ bottom: rest(b.bottom), top: rest(b.top) });
}

/** Kus za hřebenem nižší roviny: svislé čelo v přímce `k` se skloní do pokosu, ve kterém na ni navazuje. */
function mitred(b: Body, k: Cut, strip: NonNullable<OverlapPair['strip']>, low: Face, high: Face): Body {
  // Líc zvednutý dřívějším ořezem na jinou krytinu do pokosu nepatří.
  if (Math.abs(low.a - high.a) + Math.abs(low.b - high.b) > 1e-6) return b;
  const move = (ps: readonly Vec3[], f: Face) => {
    const to = strip.ridge(f);
    const along = to.n.x * strip.along.x + to.n.y * strip.along.y;
    return ps.map((p) => {
      if (Math.abs(k.n.x * p.x + k.n.y * p.y - k.c) > 0.01 || Math.abs(along) < 1e-6) return p;
      const t = (to.c - to.n.x * p.x - to.n.y * p.y) / along;
      const q = { x: p.x + strip.along.x * t, y: p.y + strip.along.y * t };
      return { ...q, z: zOf(f, q) };
    });
  };
  return { bottom: move(b.bottom, low), top: move(b.top, high) };
}

/** Je přímka `k` hřebenem, ve kterém se nižší rovina s pokračující rovinou potká? */
function isRidge(k: Cut, pair: OverlapPair): boolean {
  const r = pair.strip?.ridge(pair.own);
  return !!r && k.n.x * r.n.x + k.n.y * r.n.y > 0.9999 && Math.abs(k.c - r.c) < 5;
}

function cutSolid<T extends RoofSolid>(s: T, pair: OverlapPair, p: RoofPlane, done: readonly Face[]): T[] {
  const { strip: on } = pair;
  const beyond = part(s, pair.beyond);
  const over = [...(on ? [on.limit] : []), ...pair.under].reduce<Body | null>(part, beyond);
  if (!beyond || !over) return [s];
  const layer = { low: faceOf(p, s.bottom, done), high: faceOf(p, s.top) };
  if (!pair.end && over.bottom.every((q) => zOf(layer.low, q) >= zOf(pair.top, q) - 0.01)) return [s];
  const main = part(s, flip(pair.beyond));
  const out: Body[] = main ? [on ? tidy(main) : main] : [];
  let rest: Body | null = beyond;
  if (on) {
    const next = part(rest, flip(on.limit));
    if (next) out.push(tidy(next));
    rest = part(rest, on.limit);
    rest = rest && tidy(rest);
  }
  // Hřeben až nakonec: pokos patří jen kusu přímo za nižší rovinou.
  const under = on ? [...pair.under].sort((x, y) => +isRidge(x, pair) - +isRidge(y, pair)) : pair.under;
  for (const k of under) {
    const beside = part(rest, flip(k));
    if (beside) out.push(on && isRidge(k, pair) ? mitred(beside, k, on, layer.low, layer.high) : beside);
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
  for (const [i, pair] of pairs.entries()) {
    const done = pairs.slice(0, i).map((x) => x.top);
    const p = geo.planes.find((q) => q.edge === pair.plane) as RoofPlane;
    out = out.flatMap((s) => (s.plane === pair.plane ? cutSolid(s, pair, p, done) : [s]));
  }
  return out;
}

/** Roviny s přesahem, který se o sousední krytinu ořízl nebo tam skončil (hrany ve 3D). */
export function overlapPlanes(geo: RoofGeometry, whole: readonly RoofSolid[]): ReadonlySet<number> {
  const kept = new Set(cutOverlaps(geo, whole, whole));
  return new Set(whole.flatMap((s) => (kept.has(s) ? [] : [s.plane])));
}
