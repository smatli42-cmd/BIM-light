// Kam až smí prodloužení napojeného stropu (nálezy ze skutečného projektu 30. 12. 2026): za hranou obrysu ho zastaví
// líc stěny, která prochází jeho výškou, sousední strop a obrys střechy. Co je za překážkou po spádu (ve „stínu“),
// strop nepokryje. Průsečík se střechou počítá dál pokos (joint.ts); tady jde jen o půdorys.
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  unionRings,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { cleanRing, snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea, slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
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

/** Prochází stěna výškou stropu (z0–z1)? Stěna připojená k téže střeše dojde až k ní, tedy ano. */
function crosses(model: Model, w: Wall, slab: Slab, [z0, z1]: readonly [number, number]): boolean {
  if (w.roofAttach?.roofId === slab.roofJoin?.roofId) return true;
  const h = wallHeight(model, w);
  return h.top > z0 + 1 && h.bottom < z1 - 1;
}

/** Překážky v půdorysu: stěny procházející výškou stropu a ostatní stropy. */
function obstacles(model: Model, slab: Slab) {
  const { bottom, top } = slabLevels(model, slab);
  const walls = allWalls(model).flatMap((w) =>
    canJoinStatus(w.status, slab.status) && crosses(model, w, slab, [bottom, top])
      ? [{ ring: ccw(wallFootprint(model, w)), wall: true }]
      : [],
  );
  const slabs = allSlabs(model).flatMap((s) => {
    if (s.id === slab.id || !canJoinStatus(s.status, slab.status)) return [];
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

/** Části prodloužení, kam strop nesmí: za překážkou a mimo střechu. */
export function blockedParts(
  model: Model,
  slab: Slab,
  parts: readonly Stretch[],
  roof: readonly (readonly Vec2[])[],
): PlanePolygon[] {
  const own = [slab.outline];
  const strips = parts.map((p) => ({ down: p.down, area: difference(planePolygon(p.ring), own) }));
  const list = obstacles(model, slab);
  return strips.flatMap(({ down, area }) => [
    ...difference(area, roof),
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
