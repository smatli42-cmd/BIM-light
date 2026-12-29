// Ručně posazený počátek spárořezu po otočení a zrcadlení i s místností: křížení spár zůstane u téže dlaždice,
// rohu nebo okna (posun je uložený vůči rohu plochy a po zrcadlení by se počítal od druhého konce).
// Směr spár podlahy patří typu povrchu (osy půdorysu), po otočení o obecný úhel se tedy nenatáčí.
import type { SurfaceFrame, Vec3 } from '../covering/frame.ts';
import { surfacePoint } from '../covering/frame.ts';
import { nearestOrigin } from '../covering/tile-frame.ts';
import { splitPartKey } from '../covering/tile-parts.ts';
import { roomTiling, tileOriginKey, type SurfaceTiling } from '../covering/tiles.ts';
import { bounds } from '../covering/tiling.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { putRooms } from '../model/update.ts';
import type { Room } from '../room/types.ts';
import { mapPt, type Similarity } from './similar.ts';
import type { TurnedRoom } from './turn-divisions.ts';

const EPS = 1e-6;
const isZero = (p: Vec2) => Math.abs(p.x) < EPS && Math.abs(p.y) < EPS;

/** Souřadnice bodu v rovině plochy; válcová plocha = null. */
function inPlane(f: SurfaceFrame, p: Vec3): Vec2 | null {
  if (!('u' in f)) return null;
  const d = { x: p.x - f.origin.x, y: p.y - f.origin.y, z: p.z - f.origin.z };
  const along = (a: Vec3) => d.x * a.x + d.y * a.y + d.z * a.z;
  return { x: along(f.u), y: along(f.v) };
}

const mapped = (t: Similarity, p: Vec3): Vec3 => ({ ...mapPt(t, p), z: p.z });

const middle = (x: SurfaceTiling): Vec3 => {
  const b = bounds(x.polygons);
  return surfacePoint(x.surface.frame, { x: (b.u0 + b.u1) / 2, y: (b.v0 + b.v1) / 2 });
};

/** Má plocha vlastní počátek (nenavazuje přes roh na jinou)? */
const isOwn = (x: SurfaceTiling): boolean =>
  !!x.originKey && splitPartKey(x.originKey).base === tileOriginKey(x.surface);

/** Táž část plochy po shodnosti: stejné místo, stěna a díl, nejblíž ležící střed. */
function twin(x: SurfaceTiling, now: readonly SurfaceTiling[], t: Similarity, room: TurnedRoom) {
  const at = mapped(t, middle(x));
  const far = (y: SurfaceTiling) => {
    const p = middle(y);
    return Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
  };
  return now
    .filter((y) => {
      const [a, b] = [x.surface, y.surface];
      const wall = !b.wallId || room.wallOf(b.wallId) === a.wallId;
      return isOwn(y) && a.place === b.place && wall && a.side === b.side && a.region === b.region;
    })
    .sort((a, b) => far(a) - far(b))[0];
}

/** Posun, se kterým křížení spár plochy `y` padne na zobrazené křížení plochy `x`. */
function offsetOf(x: SurfaceTiling, y: SurfaceTiling, t: Similarity): Vec2 | null {
  const at = inPlane(y.surface.frame, mapped(t, surfacePoint(x.surface.frame, x.layout.cross)));
  if (!at) return null;
  const { cross, origin, anchor } = y.layout;
  const free = { x: at.x - (cross.x - origin.x), y: at.y - (cross.y - origin.y) };
  const near = nearestOrigin(free, anchor, y.tile);
  return { x: near.x - anchor.x, y: near.y - anchor.y };
}

function turnedRoom(before: Model, after: Model, t: Similarity, x: TurnedRoom): Room | null {
  const [old, room] = [before.rooms[x.from], after.rooms[x.to]];
  const stored = room?.coverings?.tileOrigins;
  if (!old || !room || !stored || !Object.keys(stored).length) return null;
  const now = roomTiling(after, room);
  const next: [string, Vec2][] = roomTiling(before, old)
    .filter((s) => isOwn(s) && !isZero(s.offset))
    .flatMap((s) => {
      const y = twin(s, now, t, x);
      const offset = y && offsetOf(s, y, t);
      return y?.originKey && offset ? [[y.originKey, offset]] : [];
    });
  if (!next.length) return null;
  const turned = new Set(next.map(([key]) => splitPartKey(key).base));
  const kept = Object.entries(stored).filter(([key]) => !turned.has(splitPartKey(key).base));
  const tileOrigins = Object.fromEntries([...kept, ...next.filter(([, o]) => !isZero(o))]);
  return { ...room, coverings: { ...room.coverings, tileOrigins } };
}

/** Model s počátky spárořezu zobrazených místností na jejich místě (až po dělení ploch – `turnDivisions`). */
export function turnOrigins(before: Model, after: Model, t: Similarity, rooms: readonly TurnedRoom[]): Model {
  const next = rooms.flatMap((x) => turnedRoom(before, after, t, x) ?? []);
  return next.length ? putRooms(after, next) : after;
}
