// Hrany podhledu (návrh podhledů, kap. 3, pravidlo 2): nikde se neukládají. Kde se podél okraje plochy mění výška,
// vznikne čelo – k vyšší úrovni, k sousednímu podhledu, nebo u volného okraje až ke stropu. U stěny čelo není, jen její
// ukončení. Tvar čela je uložená volba dvojice úrovní nebo stěny (P4); tělesa z hran počítá edge-bodies.ts.
import type { PlanePolygon } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { boxAt } from '../beam-box/cuts.ts';
import type { Model } from '../model/types.ts';
import { chainOf, isCorner, type Chain, type RingSide } from './edge-chain.ts';
import type { CeilingEdgeType } from './edge-types.ts';
import { typesOf, type RunType } from './edge-use.ts';
import { hangLevel } from './hang.ts';
import { risesAlong } from './rises.ts';
import { edgesOf, insidePolys, lerp, ringsOf, splitBy, toSegment, type Segment } from './segments.ts';
import { roomPolys, sharesSpace, solvedCeilings, type CeilingRegion, type CeilingSolved } from './solve.ts';
import { ON_WALL, orientedRings, wallAt, wallSides, type CeilingWallSide } from './walls.ts';

/** Tak daleko za hranou se hledá soused (mm). */
const PROBE = 1.5;
/** Menší rozdíl výšek hranu nemá (mm). */
export const SAME = 0.5;

export interface CeilingEdge {
  /** Nižší úroveň, které čelo patří. */
  readonly levelId: Id;
  /** Vyšší strana; null = volný okraj, čelo jde ke stropu. */
  readonly upper: { readonly ceilingId: Id; readonly levelId: Id } | null;
  /** Hrana v půdorysu, nižší plocha vlevo. */
  readonly a: Vec2;
  readonly b: Vec2;
  /** Spodní líc nižší a vyšší strany (u volného okraje strop) nad ±0,000 (mm). */
  readonly bottom: number;
  readonly top: number;
  /** Čelo se šikmou horní hranou (podhled vikýře): výška na začátku a konci; `top` je pak průměr. */
  readonly slant?: Slant;
}

export type Slant = readonly [number, number];

/** Úsek hrany mezi rohy (zaoblený roh úsek nedělí) s tvarem čela, nebo ukončení u jedné stěny. */
export interface EdgeRun {
  readonly place: 'edge' | 'wall';
  readonly levelId: Id;
  readonly upper: CeilingEdge['upper'];
  readonly bottom: number;
  readonly top: number;
  readonly type: CeilingEdgeType;
  /** Stěna, u které úsek je (i přes otevřený kaslík); null = hrana mezi výškami. */
  readonly wall: CeilingWallSide | null;
  readonly slant?: Slant;
  readonly chain: Chain;
  readonly edges: readonly CeilingEdge[];
}

/** Kus obrysu plochy: hrana, stěna, nebo nic (sousední nižší či stejná plocha). */
export interface Side extends RingSide {
  readonly place: 'edge' | 'wall' | 'none';
  readonly upper: CeilingEdge['upper'];
  readonly top: number;
  readonly slant?: Slant;
  readonly wall: CeilingWallSide | null;
}

interface Around {
  readonly regions: readonly { ceilingId: Id; region: CeilingRegion }[];
  readonly rooms: readonly PlanePolygon[];
  readonly walls: readonly CeilingWallSide[];
}

const gone = (s: CeilingSolved) => s.ceiling.status === 'demolished';

const around = (m: Model, s: CeilingSolved): Around => ({
  regions: solvedCeilings(m)
    .filter((x) => x.ceiling.storeyId === s.ceiling.storeyId)
    .filter((x) => x === s || x.ceiling.variant.kind === s.ceiling.variant.kind)
    // Bouraný podhled s novým nesousedí, čelo nového jde kolem něj až ke stropu.
    .filter((x) => gone(x) === gone(s))
    .flatMap((x) => x.regions.map((region) => ({ ceilingId: x.ceiling.id, region }))),
  rooms: s.room
    ? Object.values(m.rooms).flatMap((r) => (sharesSpace(s.ceiling, r) ? roomPolys(m, r) : []))
    : [],
  walls: wallSides(m, s.room),
});

const rightOf = (a: Vec2, b: Vec2, by: number): Vec2 => {
  const l = dist(a, b) || 1;
  const c = lerp(a, b, 0.5);
  return { x: c.x + ((b.y - a.y) / l) * by, y: c.y - ((b.x - a.x) / l) * by };
};

/** Co je za kusem obrysu plochy `r` (plocha vlevo). */
function classified(
  m: Model,
  s: CeilingSolved,
  r: CeilingRegion,
  near: Around,
  walls: readonly Segment[],
  [a, b]: Segment,
): Side {
  const none: Side = { a, b, place: 'none', upper: null, top: r.bottom, wall: null };
  const mid = lerp(a, b, 0.5);
  const outside = rightOf(a, b, PROBE);
  if (walls.some((w) => toSegment(mid, w) < ON_WALL))
    return { ...none, place: 'wall', wall: wallAt(near.walls, mid) };
  if (s.room && !insidePolys(outside, near.rooms)) return none;
  // Za zlomem pokračuje podhled šikminou.
  if (s.slopes.some((p) => insidePolys(outside, p.polygons))) return none;
  // Čelo ke kaslíku na trám má kaslík.
  if (boxAt(m, outside, r.bottom)) return none;
  const [next] = near.regions
    .filter((x) => x.region !== r && insidePolys(outside, x.region.polygons))
    .sort((x, y) => x.region.bottom - y.region.bottom);
  if (next && next.region.bottom < r.bottom + SAME) return none;
  const own = s.ceiling.outline;
  if (!next && own.kind === 'own' && own.rises) {
    const [h0, h1] = risesAlong(own, a, b);
    const top = r.bottom + (h0 + h1) / 2;
    if (Math.max(h0, h1) < SAME) return none;
    return { ...none, place: 'edge', top, ...(Math.abs(h0 - h1) > SAME && { slant: [h0, h1] as const }) };
  }
  const upper = next ? { ceilingId: next.ceilingId, levelId: next.region.levelId } : null;
  const top = next ? next.region.bottom : hangLevel(m, s, outside);
  // Pod šikminou je konstrukce za okrajem níž než podhled: žádné čelo tu není.
  return top < r.bottom + SAME ? none : { ...none, place: 'edge', upper, top };
}

const sameUpper = (p: CeilingEdge['upper'], q: CeilingEdge['upper']) =>
  p?.ceilingId === q?.ceilingId && p?.levelId === q?.levelId;
const sameSide = (p: Side, q: Side) =>
  p.place === q.place &&
  sameUpper(p.upper, q.upper) &&
  !p.slant &&
  !q.slant &&
  Math.abs(p.top - q.top) < SAME &&
  p.wall?.wallId === q.wall?.wallId &&
  p.wall?.side === q.wall?.side;

/** Navazující kusy téže čáry se stejným sousedem se spojí, i přes začátek obrysu. */
function merged(list: readonly Side[]): Side[] {
  const out: Side[] = [];
  const joins = (p: Side, q: Side) =>
    sameSide(p, q) && dist(p.b, q.a) < 0.01 && toSegment(p.b, [p.a, q.b]) < 0.01;
  for (const x of list) {
    const last = out[out.length - 1];
    if (last && joins(last, x)) out[out.length - 1] = { ...last, b: x.b };
    else out.push(x);
  }
  const [first, last] = [out[0], out[out.length - 1]];
  if (out.length > 2 && first && last && joins(last, first)) {
    out[0] = { ...first, a: last.a };
    out.pop();
  }
  return out;
}

/** Úseky: po sobě jdoucí kusy se stejným sousedem, mezi kterými není roh; dvojice indexů od–do (dokola). */
function spans(sides: readonly Side[]): [number, number][] {
  const n = sides.length;
  const at = (i: number) => sides[((i % n) + n) % n] as Side;
  const goesOn = (i: number) =>
    at(i).place !== 'none' &&
    sameSide(at(i), at(i + 1)) &&
    dist(at(i).b, at(i + 1).a) < 1.5 &&
    !isCorner(at(i), at(i + 1));
  let start = 0;
  while (start < n && goesOn(start - 1)) start++;
  if (start === n) return n ? [[0, n - 1]] : [];
  const out: [number, number][] = [];
  for (let i = start; i < start + n; i++) {
    const last = out[out.length - 1];
    if (last && last[1] === i - 1 && goesOn(i - 1)) last[1] = i;
    else if (at(i).place !== 'none') out.push([i, i]);
  }
  return out;
}

/** Obrys plochy rozdělený na kusy a úseky. */
interface Ring {
  readonly sides: readonly Side[];
  readonly spans: readonly [number, number][];
}

const sidesOf = ({ sides }: Ring, [i, j]: readonly [number, number]): Side[] =>
  Array.from({ length: j - i + 1 }, (_, k) => sides[(i + k) % sides.length] as Side);

function ringRuns(r: CeilingRegion, ring: Ring, types: readonly RunType[]): EdgeRun[] {
  const n = ring.sides.length;
  /** Tvar každého kusu obrysu; stejný druh se v rohu potká na pokosu. */
  const kind = new Map<number, string>();
  ring.spans.forEach(([i, j], k) => {
    for (let q = i; q <= j; q++) kind.set(q % n, `${types[k]?.wall ? 'w' : 'e'}${types[k]?.type.id}`);
  });
  const joined = (i: number) => kind.has(i) && kind.get(i) === kind.get((i + 1) % n);
  return ring.spans.map((span, k): EdgeRun => {
    const own = sidesOf(ring, span);
    const [first] = own as [Side];
    const slant = first.slant && { slant: first.slant };
    const base = { levelId: r.levelId, upper: first.upper, bottom: r.bottom, top: first.top, ...slant };
    return {
      ...base,
      place: first.place === 'wall' ? 'wall' : 'edge',
      ...(types[k] as RunType),
      chain: chainOf(ring.sides, ...span, joined),
      edges: own.map((x) => ({ ...base, top: x.top, a: x.a, b: x.b })),
    };
  });
}

function regionRuns(m: Model, s: CeilingSolved, r: CeilingRegion, near: Around): EdgeRun[] {
  const walls = near.rooms.flatMap((p) => ringsOf([p])).flatMap(edgesOf);
  const others = near.regions.filter((x) => x.region !== r);
  const cuts = [
    ...walls,
    ...near.walls.map((w): Segment => [w.a, w.b]),
    ...others.flatMap((x) => ringsOf(x.region.polygons)).flatMap(edgesOf),
  ];
  const rings = orientedRings(r.polygons).map((ring): Ring => {
    const parts = edgesOf(ring).flatMap((e) => (dist(...e) < ON_WALL ? [] : splitBy(e, cuts)));
    const sides = merged(parts.map((p) => classified(m, s, r, near, walls, p)));
    return { sides, spans: spans(sides) };
  });
  // Výjimka úseku patří nejbližšímu úseku celé plochy, proto se tvary určí pro všechny obrysy najednou.
  const types = typesOf(
    m,
    s,
    r.levelId,
    rings.flatMap((ring) => ring.spans.map((x) => sidesOf(ring, x))),
  );
  let from = 0;
  return rings.flatMap((ring) => {
    const own = types.slice(from, (from += ring.spans.length));
    return ringRuns(r, ring, own);
  });
}

const cache = new WeakMap<Model, Map<Id, readonly EdgeRun[]>>();

/** Úseky hran a ukončení u stěn podhledu s tvarem (jednou pro model). */
export function ceilingRuns(m: Model, s: CeilingSolved): readonly EdgeRun[] {
  const known = cache.get(m) ?? new Map<Id, readonly EdgeRun[]>();
  cache.set(m, known);
  const hit = known.get(s.ceiling.id);
  if (hit) return hit;
  const near = around(m, s);
  const list = s.regions.flatMap((r) => regionRuns(m, s, r, near));
  known.set(s.ceiling.id, list);
  return list;
}

/** Hrany podhledu, kde se mění výška, jako úsečky. */
export const ceilingEdges = (m: Model, s: CeilingSolved): readonly CeilingEdge[] =>
  ceilingRuns(m, s).flatMap((r) => (r.place === 'edge' ? r.edges : []));
