// Kam až smí prodloužení napojeného stropu (nálezy ze skutečného projektu 30. 12. 2026): za hranou obrysu ho zastaví
// líc stěny, která prochází jeho výškou, sousední strop a obrys střechy. Co je za překážkou po spádu (ve „stínu“),
// strop nepokryje. Průsečík se střechou počítá dál pokos (joint.ts); tady jde jen o půdorys.
import { insideRing } from '../covering/clip-line.ts';
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  unionRings,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { cleanRing, snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { readValue } from '../memo/read-value.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { planeZ, roofGeometry } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { signedArea, slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';

/** Část prodloužení za hranou obrysu a směr, kterým se strop prodlužuje (k okapu). */
export interface Stretch {
  readonly ring: readonly Vec2[];
  readonly down: Vec2;
}

/** Překryv, který se bere jen jako chyba výpočtu (mm²). */
const TINY = 1000;
/** Daleko za střechou (mm). */
const FAR = 1e5;
/** Stěna s osou blíž než 45° ke spádu strop dělí, ale nekončí ho (kosinus). */
const ALONG = Math.SQRT1_2;

const ccw = (r: readonly Vec2[]) => snapRing(signedArea(r) < 0 ? [...r].reverse() : r);

/** Běží stěna po spádu (kolmo k okapu)? */
function along(ring: readonly Vec2[], down: Vec2): boolean {
  const [a, b] = ring.reduce<[number, number]>(
    (best, p, i) => {
      const q = ring[(i + 1) % ring.length] as Vec2;
      const v: [number, number] = [q.x - p.x, q.y - p.y];
      return Math.hypot(...v) > Math.hypot(...best) ? v : best;
    },
    [0, 0],
  );
  return Math.abs(a * down.x + b * down.y) > ALONG * Math.hypot(a, b);
}

/** Nejvyšší bod roviny jiné střechy nad stěnou – z rovin, ne z těles: ta závisí zase na stropech pod ní. */
function roofTopOver(model: Model, roofId: Id, ring: readonly Vec2[]): number {
  const roof = findRoof(model, roofId);
  if (!roof) return Number.NEGATIVE_INFINITY;
  const geo = roofGeometry(model, roof);
  return Math.max(
    ...ring.flatMap((q) =>
      geo.planes.filter((p) => insideRing(q, p.polygon)).map((p) => planeZ(geo, p.edge, q)),
    ),
    Number.NEGATIVE_INFINITY,
  );
}

interface PlanWall {
  readonly path: Wall['path'];
  readonly ring: readonly Vec2[];
  readonly crosses: boolean;
}

/** Stěny stejné fáze: prochází výškou stropu (stěna připojená k téže střeše dojde až k ní), nebo končí pod ním. */
const wallsBy = modelMemo(
  (slabId: Id) => slabId,
  (given, slabId: Id): PlanWall[] => {
    const model = usableModel(given);
    const slab = model.elements[slabId];
    if (slab?.category !== 'slab') return [];
    const lv = slabLevels(model, slab);
    return allWalls(model).flatMap((w) => {
      if (!canJoinStatus(w.status, slab.status)) return [];
      const ring = ccw(wallFootprint(model, w));
      const roofId = w.roofAttach?.roofId;
      if (roofId === slab.roofJoin?.roofId) return [{ path: w.path, ring, crosses: true }];
      const h = resolveHeight(model, w.height);
      const top = roofId ? Math.max(h.top, roofTopOver(model, roofId, ring)) : h.top;
      if (h.bottom >= lv.top - 1) return [];
      return [{ path: w.path, ring, crosses: top > lv.bottom + 1 }];
    });
  },
  40,
);

const planWalls = (model: Model, slab: Slab): readonly PlanWall[] =>
  readValue(model, `ceilingWalls/${slab.id}`, (m) => wallsBy(m, slab.id));

/** Půdorysy stěn, které procházejí výškou stropu. */
export const crossingWalls = (model: Model, slab: Slab): (readonly Vec2[])[] =>
  planWalls(model, slab).flatMap((w) => (w.crosses ? [w.ring] : []));

/** Stěny, které končí pod stropem. */
export const lowWalls = (model: Model, slab: Slab) => planWalls(model, slab).filter((w) => !w.crosses);

/** Překážky v půdorysu: stěny procházející výškou stropu a ostatní stropy. */
function obstacles(model: Model, slab: Slab) {
  const { bottom, top } = slabLevels(model, slab);
  const walls = crossingWalls(model, slab).map((ring) => ({ ring, wall: true }));
  const slabs = allSlabs(model).flatMap((s) => {
    if (s.id === slab.id || !model.storeys[s.storeyId] || !canJoinStatus(s.status, slab.status)) return [];
    const lv = slabLevels(model, s);
    const beside = s.slabFunction === 'ceiling' && s.storeyId === slab.storeyId;
    return beside || (lv.top > bottom + 1 && lv.bottom < top - 1)
      ? [{ ring: ccw(s.outline), wall: false }]
      : [];
  });
  return [...walls, ...slabs];
}

/** Plocha protažená po spádu daleko za střechu. */
function shadow(polys: readonly PlanePolygon[], down: Vec2): PlanePolygon[] {
  const far = (p: Vec2) => ({ x: p.x + down.x * FAR, y: p.y + down.y * FAR });
  return unionRings(
    polys.flatMap(({ outer: r }) => [
      ccw(r),
      ...r.flatMap((p, i) => {
        const q = r[(i + 1) % r.length] as Vec2;
        const quad = [p, far(p), far(q), q];
        return Math.abs(signedArea(quad)) > 1 ? [ccw(quad)] : [];
      }),
    ]),
  );
}

/** Napojená rovina střechy: směr po spádu a půdorys. */
export interface DownPlane {
  readonly plane: number;
  readonly down: Vec2;
  readonly region: readonly Vec2[];
}

/**
 * Prodloužení, které patří sousednímu stropu: dva stropy vedle sebe se k téže rovině prodlouží každý svým pruhem po
 * spádu. Bez toho by strop napojený k více okapům (valba) obešel souseda za rohem a oba by se tam překryly.
 */
function besideParts(model: Model, slab: Slab, planes: readonly DownPlane[]): PlanePolygon[] {
  const near = allSlabs(model).filter(
    (s) =>
      s.id !== slab.id &&
      s.slabFunction === 'ceiling' &&
      s.storeyId === slab.storeyId &&
      s.roofJoin?.roofId === slab.roofJoin?.roofId &&
      canJoinStatus(s.status, slab.status),
  );
  if (!near.length) return [];
  return planes.flatMap(({ plane, down, region }) => {
    const beside = near.filter((s) => s.roofJoin?.planes.includes(plane));
    if (!beside.length) return [];
    const own = shadow(planePolygon(slab.outline), down).map((p) => p.outer);
    // Jen v té rovině, která tímto směrem opravdu klesá: za nárožím už patří pruh jinému směru.
    return beside.flatMap((s) =>
      intersectPolys(difference(shadow(planePolygon(s.outline), down), own), planePolygon(ccw(region))),
    );
  });
}

/** Části prodloužení, kam strop nesmí: za překážkou a mimo střechu. */
export function blockedParts(
  model: Model,
  slab: Slab,
  parts: readonly Stretch[],
  roof: readonly (readonly Vec2[])[],
  planes: readonly DownPlane[],
): PlanePolygon[] {
  const own = [slab.outline];
  const strips = parts.map((p) => ({ down: p.down, area: difference(planePolygon(p.ring), own) }));
  const list = obstacles(model, slab);
  const beside = besideParts(model, slab, planes);
  return strips.flatMap(({ down, area }) => [
    ...difference(area, roof),
    ...(beside.length ? intersectPolys(area, beside) : []),
    ...list.flatMap(({ ring, wall }) => {
      if (wall && along(ring, down)) return [];
      const hit = intersectPolys(area, planePolygon(ring));
      return polygonsArea(hit) > TINY ? intersectPolys(area, shadow(hit, down)) : [];
    }),
  ]);
}

/** Zasahuje plocha do zakázaných částí? */
export const reaches = (area: readonly PlanePolygon[], blocked: readonly PlanePolygon[]): boolean =>
  blocked.length > 0 && polygonsArea(intersectPolys(area, blocked)) > TINY;

/** Půdorys bez zakázaných částí; zbytek, který na obrys stropu nenavazuje, odpadne. */
export function withoutBlocked(
  area: readonly PlanePolygon[],
  blocked: readonly PlanePolygon[],
  outline: readonly Vec2[],
): PlanePolygon[] {
  const own = planePolygon(outline);
  return difference(
    area,
    blocked.map((b) => b.outer),
  )
    .filter((p) => polygonsArea(intersectPolys([p], own)) > TINY)
    .map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map(cleanRing) }));
}
