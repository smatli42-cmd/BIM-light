// Předmět uchycený na stěnu po příkazu (základ 4): kam až jeho líc sahá, na jakou stěnu přejde po posunu nebo otočení
// rukou a jak se změní výška středu, když se změní výška kusu (spodek stojí na podlaze dál).
import type { Id } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import { faceOf, type FaceMount, type WallSideFace } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { faceLine } from './face-line.ts';
import { isCornerItem, isWallFixture } from './kind.ts';
import { cornerAxis, cornerOf, wallMount } from './place.ts';
import { ATTACH_REACH, nearestWall, type WallHit } from './spot.ts';

/** Leží místo `u` na líci stěny? V rohu smí být líc delší než referenční čára. */
export function onWallFace(
  m: Model,
  h: { readonly wall: Id; readonly face: WallSideFace },
  u: number,
): boolean {
  const line = faceLine(m, h.wall, h.face);
  if (!line) return false;
  const f = wallGeometry(m, line.wall).faces[h.face];
  const ends = line.arc ? line.ends : [...line.ends, line.tOf(f.start), line.tOf(f.end)];
  const t = line.toT(u);
  return t >= Math.min(...ends) - 1 && t <= Math.max(...ends) + 1;
}

const angleGap = (a: number, b: number) => {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d);
};

/** Otočil příkaz kus sám (stěna stojí)? Pak už k ní zády není. Po oblouku se natočení mění i pouhým posunem. */
export function turnedAway(was: Item | undefined, m: Model, it: Item, mount: FaceMount): boolean {
  if (!('wall' in mount.host) || !isWallFixture(m, it)) return false;
  const line = faceLine(m, mount.host.wall, mount.host.face);
  if (!line || (line.arc && was && angleGap(was.rotation, it.rotation) <= 1)) return false;
  return angleGap(line.at(line.tOf(it.point)).facing, it.rotation) > 1;
}

/** Stěna, na kterou posunutý nebo otočený předmět přejde: ta za jeho zády, po posunu i jiná v dosahu. */
export function newWall(m: Model, it: Item, turned: boolean): FaceMount | null {
  const same = (h: WallHit) => angleGap(h.line.at(h.t).facing, it.rotation) <= 1;
  const near = (fits?: (h: WallHit) => boolean) => nearestWall(m, it.storeyId, it.point, ATTACH_REACH, fits);
  const h = near(same) ?? (turned ? null : near());
  return h && wallMount(m, it, h.line, h.line.tOf(it.point));
}

const cornerIn = (m: Model, it: Item, { host }: FaceMount) => {
  const line = 'wall' in host ? faceLine(m, host.wall, host.face) : null;
  return line && cornerOf(m, it, line, line.tOf(it.point));
};

/**
 * Sprcha a rohová vana přesunutá nebo zkopírovaná do druhého rohu se zrcadlí, aby zůstala oběma stranami u stěn. Zůstala-li ve svém
 * rohu, platí její (i ruční) zrcadlení. Nový kus s hotovým uložením (`shifted` = false) je vložený, ne kopie.
 */
export function cornerAfterMove(before: Model, m: Model, it: Item, mount: FaceMount, shifted: boolean): Item {
  const was = before.items?.[it.id];
  if (!isCornerItem(m, it) || (was ? was.mirrored !== it.mirrored : !shifted)) return it;
  const corner = cornerIn(m, it, mount);
  const old = was && faceOf(was);
  if (!corner || (old && cornerIn(before, was, old) === corner)) return it;
  return it.mirrored === (corner === 'right') ? it : { ...it, mirrored: corner === 'right' };
}

/** Uložení po změně šířky: vana a sprcha v rohu v něm zůstane (cornerAxis). */
export function keptCorner(before: Model, m: Model, it: Item, mount: FaceMount): FaceMount {
  const was = before.items?.[it.id];
  if (!was || !('wall' in mount.host) || !isWallFixture(m, it)) return mount;
  if (itemShape(before, was)?.width === itemShape(m, it)?.width) return mount;
  const line = faceLine(m, mount.host.wall, mount.host.face);
  const t = line?.toT(mount.u);
  const next = line && t !== undefined ? cornerAxis(before, was, m, it, line, t) : t;
  return line && next !== undefined && next !== t ? { ...mount, u: line.toU(next) } : mount;
}

/** O kolik výš je střed kusu, když změna míry nemá hnout spodkem. */
export function riseOf(before: Model, m: Model, was: Item, it: Item): number {
  if (!isWallFixture(m, it)) return 0;
  return ((itemShape(m, it)?.height ?? 0) - (itemShape(before, was)?.height ?? 0)) / 2;
}
