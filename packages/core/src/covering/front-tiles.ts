// Spáry přes předstěnu (návrh kap. 5: předstěna tvoří se stěnou jeden pohled): líc předstěny a stěna za ní mají jednu
// mřížku. Řídí ji ten, kdo má uložený posun, jinak plocha blíž k podlaze (od ní se obkládá), při shodě stěna.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { FRONT_FACE, isWallFront, type FrontWall } from '../wall-front/place.ts';
import { findWall } from '../wall/queries.ts';
import type { CoveringSurface } from './surface-types.ts';
import { nearestOrigin } from './tile-frame.ts';
import { alignAnchor, bounds } from './tiling.ts';
import type { SurfaceTiling } from './tiles.ts';

/** Obložená část líce s počátkem mřížky; navázaná má klíč a posun té, která ji řídí. */
export type TiledWall = Omit<SurfaceTiling, 'layout'> & {
  readonly key: string;
  readonly origin: Vec2;
  readonly pinned: boolean;
};

const frontOf = (m: Model, s: CoveringSurface): FrontWall | null => {
  const w = s.wallId && s.side === FRONT_FACE ? findWall(m, s.wallId) : undefined;
  return isWallFront(w) ? w : null;
};

/** Je plocha lícem předstěny? Přes roh místnosti spáry nevede. */
export const onFront = (m: Model, s: CoveringSurface): boolean =>
  !!s.wallId && isWallFront(findWall(m, s.wallId));

/** O kolik je u plochy `b` větší než u plochy `a` v témže místě; null = nejsou to rovné líce stejného směru. */
function shift(a: CoveringSurface, b: CoveringSurface): number | null {
  const [p, q] = [a.frame, b.frame];
  if (p.kind !== 'plane' || q.kind !== 'plane') return null;
  if (p.u.x * q.u.x + p.u.y * q.u.y < 0.999) return null;
  return (p.origin.x - q.origin.x) * q.u.x + (p.origin.y - q.origin.y) * q.u.y;
}

const stored = (w: TiledWall) => w.offset.x !== 0 || w.offset.y !== 0;

/** Plocha `slave` s mřížkou plochy `master`. */
function linked(slave: TiledWall, master: TiledWall): TiledWall {
  const du = shift(slave.surface, master.surface);
  if (du === null) return slave;
  const raw = { x: master.origin.x - du, y: master.origin.y };
  const origin = nearestOrigin(raw, alignAnchor(slave.polygons, slave.tile), slave.tile);
  return { ...slave, origin, originKey: master.originKey, offset: master.offset, pinned: true };
}

/** Části stěny za předstěnou, které na ni navazují: stejná úprava v rozsahu předstěny i těsně vedle ní. */
function around(front: TiledWall, w: FrontWall, all: readonly TiledWall[]): TiledWall[] {
  const f = bounds(front.polygons);
  return all.filter((o) => {
    if (o.surface.wallId !== w.front.wallId || o.surface.side !== w.front.face) return false;
    const du = o.type.id === front.type.id ? shift(front.surface, o.surface) : null;
    if (du === null) return false;
    const b = bounds(o.polygons);
    return b.u1 > f.u0 + du - 1 && b.u0 < f.u1 + du + 1;
  });
}

const low = (w: TiledWall) => bounds(w.polygons).v0;

export function linkFronts(m: Model, walls: ReadonlyMap<string, TiledWall>): ReadonlyMap<string, TiledWall> {
  const fronts = [...walls.values()].flatMap((t) => {
    const w = frontOf(m, t.surface);
    return w ? [{ t, w }] : [];
  });
  if (!fronts.length) return walls;
  const out = new Map(walls);
  for (const { t, w } of fronts) {
    const near = around(t, w, [...out.values()]);
    const host = near.reduce<TiledWall | null>((a, b) => (!a || low(b) < low(a) - 1 ? b : a), null);
    if (!host) continue;
    const leads = !host.pinned && (stored(t) ? !stored(host) : !stored(host) && low(t) < low(host) - 1);
    if (!leads) out.set(t.key, linked(t, host));
    else for (const o of near) if (!o.pinned && !stored(o)) out.set(o.key, linked(o, t));
  }
  return out;
}
