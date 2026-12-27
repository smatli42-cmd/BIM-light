// Hrany podhledu (návrh podhledů, kap. 3, pravidlo 2): nikde se neukládají. Kde se podél okraje plochy mění výška,
// vznikne svislé čelo – k vyšší úrovni, k sousednímu podhledu, nebo u volného okraje až ke stropu. U stěny čelo není.
// Čelo stojí na nižší straně hrany a kryje i tloušťku vyšší desky; tvary čel přijdou s P4.
import { intersectPolys, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { add, dist, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { hangLevel } from './hang.ts';
import { ceilingThickness } from './library.ts';
import { edgesOf, insidePolys, lerp, ringsOf, splitBy, toSegment, type Segment } from './segments.ts';
import {
  roomPolys,
  sharesSpace,
  solvedCeiling,
  solvedCeilings,
  type CeilingRegion,
  type CeilingSolved,
} from './solve.ts';
import type { CeilingType } from './types.ts';

/** Okraj blíž k líci stěny leží na ní; tak daleko za hranou se hledá soused (mm). */
const ON_WALL = 1;
const PROBE = 1.5;
/** Menší rozdíl výšek hranu nemá (mm). */
const SAME = 0.5;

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
}

/** Svislá deska čela: půdorysný pás tloušťky desky a výšky od–do nad ±0,000 (mm). */
export interface CeilingFace {
  readonly levelId: Id;
  readonly upper: CeilingEdge['upper'];
  readonly polygons: readonly PlanePolygon[];
  readonly z0: number;
  readonly z1: number;
  /** Spodní líc vyšší strany: čelo je vidět od spodku nižší plochy sem. */
  readonly visibleTop: number;
  readonly type: CeilingType;
}

interface Around {
  readonly regions: readonly { ceilingId: Id; region: CeilingRegion }[];
  readonly rooms: readonly PlanePolygon[];
}

const around = (m: Model, s: CeilingSolved): Around => ({
  regions: solvedCeilings(m)
    .filter((x) => x.ceiling.storeyId === s.ceiling.storeyId)
    .filter((x) => x === s || x.ceiling.variant.kind === s.ceiling.variant.kind)
    .flatMap((x) => x.regions.map((region) => ({ ceilingId: x.ceiling.id, region }))),
  rooms: s.room
    ? Object.values(m.rooms).flatMap((r) => (sharesSpace(s.ceiling, r) ? roomPolys(m, r) : []))
    : [],
});

const leftOf = ([a, b]: Segment, by: number): Vec2 => {
  const d = norm(sub(b, a));
  const c = lerp(a, b, 0.5);
  return { x: c.x - d.y * by, y: c.y + d.x * by };
};

function regionEdges(m: Model, s: CeilingSolved, r: CeilingRegion, near: Around): CeilingEdge[] {
  const walls = near.rooms.flatMap((p) => ringsOf([p])).flatMap(edgesOf);
  const others = near.regions.filter((x) => x.region !== r);
  const cuts = [...walls, ...others.flatMap((x) => ringsOf(x.region.polygons)).flatMap(edgesOf)];
  const out: CeilingEdge[] = [];
  for (const whole of ringsOf(r.polygons).flatMap(edgesOf)) {
    if (dist(...whole) < ON_WALL) continue;
    for (const part of splitBy(whole, cuts)) {
      const e: Segment = insidePolys(leftOf(part, PROBE), r.polygons) ? part : [part[1], part[0]];
      const outside = leftOf(e, -PROBE);
      if (s.room && !insidePolys(outside, near.rooms)) continue;
      const mid = lerp(...e, 0.5);
      if (walls.some((w) => toSegment(mid, w) < ON_WALL)) continue;
      const [next] = others
        .filter((x) => insidePolys(outside, x.region.polygons))
        .sort((x, y) => x.region.bottom - y.region.bottom);
      if (next && next.region.bottom < r.bottom + SAME) continue;
      const upper = next ? { ceilingId: next.ceilingId, levelId: next.region.levelId } : null;
      const top = next ? next.region.bottom : hangLevel(m, s, outside);
      // Pod šikminou je konstrukce za okrajem níž než podhled: žádné čelo tu není.
      if (top < r.bottom + SAME) continue;
      push(out, { levelId: r.levelId, upper, a: e[0], b: e[1], bottom: r.bottom, top });
    }
  }
  return out;
}

const sameUpper = (p: CeilingEdge['upper'], q: CeilingEdge['upper']) =>
  p?.ceilingId === q?.ceilingId && p?.levelId === q?.levelId;

/** Přidá hranu; navazující kus téže čáry se stejným sousedem jen prodlouží předchozí. */
function push(out: CeilingEdge[], e: CeilingEdge) {
  const last = out[out.length - 1];
  if (last && sameUpper(last.upper, e.upper) && Math.abs(last.top - e.top) < SAME) {
    const straight = (p: Vec2, q: Vec2, r: Vec2) => toSegment(q, [p, r]) < 0.01;
    if (dist(last.b, e.a) < 0.01 && straight(last.a, last.b, e.b))
      return void (out[out.length - 1] = { ...last, b: e.b });
    if (dist(last.a, e.b) < 0.01 && straight(e.a, e.b, last.b))
      return void (out[out.length - 1] = { ...last, a: e.a });
  }
  out.push(e);
}

const cache = new WeakMap<Model, Map<Id, readonly CeilingEdge[]>>();

/** Hrany podhledu, kde se mění výška (jednou pro model). */
export function ceilingEdges(m: Model, s: CeilingSolved): readonly CeilingEdge[] {
  const known = cache.get(m) ?? new Map<Id, readonly CeilingEdge[]>();
  cache.set(m, known);
  const hit = known.get(s.ceiling.id);
  if (hit) return hit;
  const near = around(m, s);
  const list = s.regions.flatMap((r) => regionEdges(m, s, r, near));
  known.set(s.ceiling.id, list);
  return list;
}

/** Pruh tloušťky `t` podél hran uvnitř nižší plochy; v rozích se pruhy přesahem spojí. */
function strip(edges: readonly CeilingEdge[], t: number, within: readonly PlanePolygon[]): PlanePolygon[] {
  const rings = edges.map(({ a, b }) => {
    const d = mul(norm(sub(b, a)), t);
    const n = { x: -d.y, y: d.x };
    const [p, q] = [sub(a, d), add(b, d)];
    return [p, q, add(q, n), add(p, n)];
  });
  return intersectPolys(within, unionRings(rings));
}

/** Deska čela je ze sádrokartonu nižší strany; kazety a lamely ho berou z vyšší, když to jde. */
const faceType = (low: CeilingType, high: CeilingType | undefined): CeilingType =>
  low.panel && high && !high.panel ? high : low;

/** Svislé desky čel podhledu, po dvojicích úrovní. */
export function ceilingFaces(m: Model, s: CeilingSolved): CeilingFace[] {
  const groups = new Map<string, CeilingEdge[]>();
  for (const e of ceilingEdges(m, s)) {
    const key = [e.levelId, e.upper?.ceilingId, e.upper?.levelId, Math.round(e.top)].join('|');
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()].flatMap((edges): CeilingFace[] => {
    const [e] = edges;
    const low = s.regions.find((r) => r.levelId === e?.levelId);
    if (!e || !low) return [];
    const high =
      e.upper && solvedCeiling(m, e.upper.ceilingId)?.regions.find((r) => r.levelId === e.upper?.levelId);
    const type = faceType(low.type, high?.type);
    const [z0, z1] = [low.top, high ? high.top : e.top];
    if (z1 - z0 < SAME) return [];
    const polygons = strip(edges, ceilingThickness(type), low.polygons);
    return polygons.length
      ? [{ levelId: e.levelId, upper: e.upper, polygons, z0, z1, visibleTop: e.top, type }]
      : [];
  });
}
