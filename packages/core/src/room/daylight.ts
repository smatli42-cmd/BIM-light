// Osvětlení místnosti (návrh střešních oken E4, česká praxe: plocha zasklení oken obytné místnosti aspoň
// 1/10 podlahové plochy). Zasklení = plochy skla z dílů okna (window/prisms.ts) u oken ve stěnách na hranici
// místnosti a u střešních oken, jejichž střed leží nad místností. Výsledek je údaj a varování, nic nemění.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { distToSegment, insidePoly } from '../roof-frame/spec.ts';
import { openingCorners, roofWindowFrame } from '../roof-window/frame.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fillPrisms, type FillBody } from '../window/prisms.ts';
import { boundingStatuses } from './bounding.ts';
import { allRoomGeometry } from './queries.ts';
import type { Room } from './types.ts';

/** Nejmenší podíl zasklení na podlahové ploše. */
export const DAYLIGHT_MIN = 0.1;
/** Okno ve stěně patří místnosti, když osa stěny v místě okna leží do této vzdálenosti od obrysu (mm). */
const NEAR = 400;

const ringArea = (r: readonly Vec2[]) =>
  Math.abs(
    r.reduce(
      (s, p, i) => s + p.x * (r[(i + 1) % r.length] as Vec2).y - (r[(i + 1) % r.length] as Vec2).x * p.y,
      0,
    ),
  ) / 2;

/** Plocha skla okna (mm²) – v pohledu, ze všech polí. */
export const glassArea = (b: FillBody): number =>
  fillPrisms(b)
    .filter((p) => p.role === 'glass')
    .reduce((s, p) => s + ringArea(p.outer), 0);

const nearOutline = (p: Vec2, ring: readonly Vec2[]) =>
  ring.some((a, i) => distToSegment(p, a, ring[(i + 1) % ring.length] as Vec2) <= NEAR);

function wallGlass(m: Model, room: Room, ring: readonly Vec2[]): number {
  const statuses = boundingStatuses(room.status);
  return Object.values(m.openings)
    .filter((o) => o.storeyId === room.storeyId && o.fill && o.variant.kind === 'main')
    .filter((o) => statuses.includes(o.status))
    .reduce((s, o) => {
      const wall = m.elements[o.hostId];
      const t = m.windowTypes[o.fill?.typeId ?? ''];
      if (wall?.category !== 'wall' || !t || t.kind !== 'window' || !o.fill) return s;
      const at = stationAt(wall.path, o.offset + o.width / 2).point;
      if (!nearOutline(at, ring)) return s;
      return s + glassArea({ type: t, fill: o.fill, width: o.width, height: o.height, frameDepth: 0 });
    }, 0);
}

/**
 * Střed okna na vnitřním líci střechy (kudy světlo vstupuje do místnosti; RC 49 – rám stojí nad krytinou,
 * střed obrysu na vnějším líci rámu leží u okapu dál ven než otvor v podhledu).
 */
function innerCenter(m: Model, o: SlabOpening): Vec2 | null {
  const f = roofWindowFrame(m, o);
  if (!f || !o.roofPlace) return null;
  const pts = openingCorners(f, o.roofPlace, f.offsets[0] ?? 0);
  return { x: pts.reduce((a, q) => a + q.x, 0) / 4, y: pts.reduce((a, q) => a + q.y, 0) / 4 };
}

function roofGlass(m: Model, room: Room, ring: readonly Vec2[]): number {
  const statuses = boundingStatuses(room.status);
  return allSlabOpenings(m)
    .filter((o) => statuses.includes(o.status))
    .filter((o) => o.storeyId === room.storeyId && o.roofPlace && o.fill && o.variant.kind === 'main')
    .reduce((s, o) => {
      const t = m.windowTypes[o.fill?.typeId ?? ''];
      const p = o.roofPlace;
      if (!t?.roof || !p || !o.fill) return s;
      if (!insidePoly(innerCenter(m, o) ?? { x: NaN, y: NaN }, ring)) return s;
      const j = t.joint;
      return (
        s +
        glassArea({ type: t, fill: o.fill, width: p.width - 2 * j, height: p.height - 2 * j, frameDepth: 0 })
      );
    }, 0);
}

export interface RoomDaylight {
  readonly roomId: string;
  /** Podlahová plocha (celý půdorys, mm²). */
  readonly floorArea: number;
  /** Plocha zasklení oken ve stěnách a ve střeše (mm²). */
  readonly wallGlass: number;
  readonly roofGlass: number;
  readonly ratio: number;
}

/** Zasklení místností podlaží (nebo všech). */
export function roomDaylight(m: Model, storeyId?: string): RoomDaylight[] {
  const geo = allRoomGeometry(m, storeyId);
  return Object.values(m.rooms)
    .filter((r) => !storeyId || r.storeyId === storeyId)
    .flatMap((r) => {
      const g = geo.get(r.id);
      if (!g || g.state !== 'ok' || g.floorArea <= 0) return [];
      const w = wallGlass(m, r, g.outline);
      const k = roofGlass(m, r, g.outline);
      return [
        { roomId: r.id, floorArea: g.floorArea, wallGlass: w, roofGlass: k, ratio: (w + k) / g.floorArea },
      ];
    });
}
