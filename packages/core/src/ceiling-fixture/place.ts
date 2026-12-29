// Kde zařízení v podhledu je (podhledy P7): výška z úrovně nad ním, bez podhledu ze stropu místnosti (základ 4, výška se
// neukládá), obrys v půdorysu a otvor v desce.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import { lengthOf } from '../electro/place.ts';
import type { ElectroElement, ElectroType, FixtureBody } from '../electro/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slopeAt } from '../ceiling/attic-parts.ts';
import { zAt } from '../wall-roof/underside.ts';
import { hangLevel } from '../ceiling/hang.ts';
import { insidePolys } from '../ceiling/segments.ts';
import {
  allCeilings,
  ceilingBase,
  roomPolys,
  sharesSpace,
  solvedCeiling,
  type CeilingRegion,
  type CeilingSolved,
} from '../ceiling/solve.ts';
import type { Room } from '../room/types.ts';
import { typeBody } from './library.ts';

export interface Fixture {
  readonly el: ElectroElement;
  readonly type: ElectroType;
  readonly body: FixtureBody;
  readonly at: Vec2;
  /** Směr délky (jednotkový). */
  readonly ex: Vec2;
}

export interface FixturePlace {
  /** Plocha, na které zařízení drží, nad ±0,000 (mm). */
  readonly level: number;
  /** Čistá podlaha pod ním. */
  readonly floor: number;
  readonly ceilingId: Id | null;
  /** Úroveň podhledu; null = strop, nebo otevřený kaslík. */
  readonly levelId: Id | null;
  /** Deska podhledu, otevřený kaslík u stěny (deska v něm není), nebo strop bez podhledu. */
  readonly on: 'board' | 'cove' | 'slab';
}

/** Tvar kusu: typ + vlastní rozměry; liniové svítidlo má délku společnou s elektrem. */
export function fixtureBody(m: Model, el: ElectroElement, t: ElectroType): FixtureBody {
  const base = typeBody(t);
  const own = el.body ?? {};
  const width = t.symbol.kind === 'linear' ? lengthOf(m, el) : (own.width ?? base.width);
  return {
    ...base,
    width,
    depth: base.round ? width : (own.depth ?? base.depth),
    ...(base.hang !== undefined && { hang: own.hang ?? base.hang }),
  };
}

export function fixtureOf(m: Model, el: ElectroElement | undefined): Fixture | null {
  if (!el?.inCeiling || el.host.kind !== 'free') return null;
  const type = m.electroTypes[el.typeId];
  if (!type) return null;
  const a = (el.host.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  return { el, type, body: fixtureBody(m, el, type), at: el.host.point, ex };
}

const cache = new WeakMap<Model, readonly Fixture[]>();
export function fixtures(m: Model): readonly Fixture[] {
  const hit = cache.get(m);
  if (hit) return hit;
  const list = Object.values(m.electroElements).flatMap((el) => fixtureOf(m, el) ?? []);
  cache.set(m, list);
  return list;
}

type Spot = Pick<ElectroElement, 'storeyId' | 'status' | 'variant'>;

/** Místnost pod bodem. */
export const roomAt = (m: Model, of: Spot, p: Vec2): Room | null =>
  Object.values(m.rooms).find((r) => sharesSpace(of, r) && insidePolys(p, roomPolys(m, r))) ?? null;

/** Podhled nad bodem (nejnižší); bouraný ani variantní se nebere, když je zařízení v hlavním modelu. */
export function ceilingOver(
  m: Model,
  of: Spot,
  p: Vec2,
): { s: CeilingSolved; region?: CeilingRegion } | null {
  let best: { s: CeilingSolved; region?: CeilingRegion } | null = null;
  for (const c of allCeilings(m)) {
    if (c.storeyId !== of.storeyId || (c.status === 'demolished') !== (of.status === 'demolished')) continue;
    if (c.variant.kind !== 'main' && of.variant.kind === 'main') continue;
    const s = solvedCeiling(m, c.id);
    if (!s || !insidePolys(p, s.plan)) continue;
    const region = s.regions.find((r) => insidePolys(p, r.polygons));
    const z = region?.bottom ?? Infinity;
    if (!best || z < (best.region?.bottom ?? Infinity)) best = { s, ...(region && { region }) };
  }
  return best;
}

/** Plocha nad bodem: deska podhledu, otevřený kaslík, nebo strop. */
export function surfaceOver(m: Model, of: Spot, p: Vec2): FixturePlace {
  const over = ceilingOver(m, of, p);
  if (over?.region) {
    const { s, region } = over;
    const ids = { ceilingId: s.ceiling.id, levelId: region.levelId };
    return { level: region.bottom, floor: s.floor, ...ids, on: 'board' };
  }
  const slope = over && slopeAt(over.s, p);
  if (over && slope) {
    const { s } = over;
    const ids = { ceilingId: s.ceiling.id, levelId: slope.levelId };
    return { level: zAt(slope.plane, p), floor: s.floor, ...ids, on: 'board' };
  }
  if (over) {
    const { s } = over;
    return { level: hangLevel(m, s, p), floor: s.floor, ceilingId: s.ceiling.id, levelId: null, on: 'cove' };
  }
  const near = planePolygon(ring({ width: 200, depth: 200 }, p, { x: 1, y: 0 }));
  const { floor, structure } = ceilingBase(m, of, roomAt(m, of, p), near);
  return { level: structure, floor, ceilingId: null, levelId: null, on: 'slab' };
}

const places = new WeakMap<Model, Map<Id, FixturePlace>>();
export function fixturePlace(m: Model, x: Fixture): FixturePlace {
  const known = places.get(m) ?? new Map<Id, FixturePlace>();
  places.set(m, known);
  const hit = known.get(x.el.id);
  if (hit) return hit;
  const made = surfaceOver(m, x.el, x.at);
  known.set(x.el.id, made);
  return made;
}

/** Nejnižší bod zařízení nad čistou podlahou (mm). */
export const fixtureClear = (x: Fixture, place: FixturePlace): number =>
  place.level - (x.body.hang ?? x.body.height) - place.floor;

/** Bodů na kruh: otvor i těleso mají stejné dělení. */
const ROUND = 24;

/** Obrys zmenšený na každé straně o `by` (mm). */
export function ring(b: Pick<FixtureBody, 'round' | 'width' | 'depth'>, at: Vec2, ex: Vec2, by = 0): Vec2[] {
  const [w, d] = [b.width / 2 - by, b.depth / 2 - by];
  const local: readonly (readonly [number, number])[] = b.round
    ? Array.from({ length: ROUND }, (_, i) => {
        const a = (2 * Math.PI * i) / ROUND;
        return [w * Math.cos(a), w * Math.sin(a)] as const;
      })
    : [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
      ];
  return local.map(([x, y]) => ({ x: at.x + ex.x * x - ex.y * y, y: at.y + ex.y * x + ex.x * y }));
}

export const fixtureOutline = (x: Fixture, by = 0): Vec2[] => ring(x.body, x.at, x.ex, by);

/** Otvory, které zařízení dělají v desce úrovně podhledu. */
export const boardCutouts = (m: Model, ceilingId: Id, levelId: Id): PlanePolygon[] =>
  fixtures(m).flatMap((x) => {
    const { rim } = x.body;
    if (rim === undefined || x.el.variant.kind !== 'main') return [];
    const p = fixturePlace(m, x);
    return p.ceilingId === ceilingId && p.levelId === levelId ? planePolygon(fixtureOutline(x, rim)) : [];
  });
