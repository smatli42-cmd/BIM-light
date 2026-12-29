// Předstěna nižší než místnost: vzduch a strop nad ní k místnosti patří (Rozhodl Code 38). Podlahu a plochu místnosti
// zmenší jako každá jiná stěna.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { allFronts } from './place.ts';

/** Nad předstěnou musí zbýt aspoň tolik místa (mm). */
const ROOM_ABOVE = 50;

function roomTop(m: Model, r: Room): number {
  const s = m.storeys[r.storeyId];
  try {
    return resolveHeight(m, { baseStoreyId: r.storeyId, baseOffset: r.floorOffset ?? 0, top: r.top }).top;
  } catch {
    return s ? s.elevation + s.height : 0;
  }
}

/** Předstěny podlaží, nad kterými místnost pokračuje. */
export function lowFronts(m: Model, r: Room): Id[] {
  const all = allFronts(m).filter((w) => w.storeyId === r.storeyId);
  if (!all.length) return [];
  const top = roomTop(m, r) - ROOM_ABOVE;
  return all.filter((w) => w.height.top.kind === 'height' && wallHeight(m, w).top < top).map((w) => w.id);
}

export interface FrontBody {
  readonly ring: readonly Vec2[];
  /** Bod uvnitř půdorysu (která výška místnosti nad ní platí). */
  readonly mid: Vec2;
  /** Výška předstěny nad podlahou `floor` (mm). */
  readonly high: number;
  /** Objem předstěny nad podlahou `floor` (mm³). */
  readonly volume: number;
}

/** Nízké předstěny uvnitř místnosti: půdorys a objem, který z ní zabírají. `inside` = leží bod v místnosti se stropem? */
export const frontBodies = (m: Model, r: Room, floor: number, inside: (p: Vec2) => boolean): FrontBody[] =>
  lowFronts(m, r).flatMap((id) => {
    const w = allFronts(m).find((x) => x.id === id);
    if (!w) return [];
    const high = Math.max(0, wallHeight(m, w).top - floor);
    return wallGeometry(m, w, Number.NEGATIVE_INFINITY).outlines.flatMap((ring): FrontBody[] => {
      const n = ring.length;
      const mid = ring.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
      return inside(mid) ? [{ ring, mid, high, volume: Math.abs(signedArea(ring)) * high }] : [];
    });
  });
