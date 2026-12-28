// Zóny povrchů ve výkresu obkladu (návrh pohled-steny-edit, prvky stavby 9): kde leží pás každé výškové
// zóny stěny (a plocha podlahy / stropu) ve výkresu a co je pod kurzorem – hranice zóny (tažení = výška
// obkladu), nebo plocha zóny (klik = výběr, štětec). Okno aplikace jen převede myš do mm výkresu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FaceSide } from '../covering/types.ts';
import { hasOverride, zoneBands, zonesFor } from '../covering/zones.ts';
import { frontAt, hitOrder } from './front-panels.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import { viewPanels } from './viewports.ts';

export interface ElevationZone {
  readonly roomId: Id;
  readonly panel: RoomElevationPanel;
  readonly place: 'wall' | 'floor' | 'ceiling';
  readonly wallId?: Id;
  readonly side?: FaceSide;
  /** Index zóny odspodu (pás nad zónami bez úpravy = počet zón); podlaha a strop −1. */
  readonly index: number;
  readonly typeId: Id | null;
  /** Výšky pásu nad čistou podlahou (stěna). */
  readonly v0: number;
  readonly v1: number;
  /** Stěna má vlastní zóny (přepis). */
  readonly own: boolean;
  /** Obdélník ve výkresu (mm): x0 < x1, y0 < y1. */
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** Nad pásem je další pás téže stěny – horní hranu jde táhnout. */
  readonly boundary: boolean;
}

function rectOf(p: RoomElevationPanel, u0: number, v0: number, u1: number, v1: number) {
  const a = toDrawing(p, { x: u0, y: v0 });
  const b = toDrawing(p, { x: u1, y: v1 });
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
}

function panelZones(model: Model, roomId: Id, p: RoomElevationPanel): ElevationZone[] {
  const room = model.rooms[roomId];
  const { box } = p;
  if (!room) return [];
  if (p.place !== 'wall' || !p.wallId || !p.side) {
    const typeId = p.place === 'floor' ? room.coverings?.floor : room.coverings?.ceiling;
    const r = rectOf(p, box.u0, box.v0, box.u1, box.v1);
    return [
      {
        roomId,
        panel: p,
        place: p.place,
        index: -1,
        typeId: typeId ?? null,
        v0: 0,
        v1: 0,
        own: false,
        ...r,
        boundary: false,
      },
    ];
  }
  const { wallId, side } = p;
  const own = hasOverride(room, wallId, side);
  const bands = zoneBands(zonesFor(room, wallId, side), box.v1).filter((b) => b.v1 > box.v0 + 0.5);
  return bands.map((b, i) => ({
    roomId,
    panel: p,
    place: 'wall' as const,
    wallId,
    side,
    index: b.index,
    typeId: b.typeId,
    v0: Math.max(b.v0, box.v0),
    v1: b.v1,
    own,
    ...rectOf(p, box.u0, Math.max(b.v0, box.v0), box.u1, b.v1),
    boundary: i < bands.length - 1,
  }));
}

/** Pásy zón všech panelů výkresu (stěny odspodu, pak podlaha a strop). */
export function elevationZones(model: Model, elevationId: Id): ElevationZone[] {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return [];
  return hitOrder(viewPanels(model, room, e)).flatMap((p) => panelZones(model, room.id, p));
}

export interface ElevationZoneHit {
  readonly zone: ElevationZone;
  /** true = kurzor je na horní hraně pásu (tažení výšky), jinak uvnitř pásu. */
  readonly boundary: boolean;
}

/** Co je ve výkresu v bodě `at` (mm výkresu): hranice zóny do `tol` (mm) má přednost před plochou. */
export function elevationZoneAt(
  model: Model,
  elevationId: Id,
  at: Vec2,
  tol: number,
): ElevationZoneHit | null {
  const all = elevationZones(model, elevationId);
  const front = frontAt(
    all.map((z) => z.panel),
    at,
  );
  const zones = front ? all.filter((z) => z.panel === front) : all;
  const inX = (z: ElevationZone) => at.x >= z.x0 - 1e-6 && at.x <= z.x1 + 1e-6;
  const edge = zones.find((z) => z.boundary && inX(z) && Math.abs(at.y - z.y1) <= tol);
  if (edge) return { zone: edge, boundary: true };
  const inside = zones.find((z) => inX(z) && at.y >= z.y0 - 1e-6 && at.y <= z.y1 + 1e-6);
  return inside ? { zone: inside, boundary: false } : null;
}
