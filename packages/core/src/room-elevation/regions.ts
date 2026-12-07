// Plochy přes zóny ve výkresu obkladu (krok C připomínek 2026-12-07; Revit Split Face): kde plocha leží
// ve výkresu, co je pod kurzorem (hrana = tažení, vnitřek = výběr / štětec) a parametry příkazů pro kreslení
// obdélníku, svislé dělení a tažení hrany – s přichycením k rohům, otvorům, hranám zón a ploch (stejné body
// jako počátek spárořezu). Okno aplikace jen převede myš do mm výkresu a spustí příkaz.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { FaceSide } from '../covering/types.ts';
import { originSnaps, snapOrigin, type SnappedOrigin } from './origin-snaps.ts';
import { toPlane } from './origins.ts';
import { panelRegions, panelRun, type PanelRegion } from './panel-regions.ts';
import { elevationPanels, toDrawing, type RoomElevationPanel } from './panels.ts';

export type RegionEdgeName = 'u0' | 'u1' | 'v0' | 'v1';

export interface ElevationRegion extends PanelRegion {
  readonly roomId: Id;
  readonly panel: RoomElevationPanel;
  readonly wallId: Id;
  readonly side: FaceSide;
  /** Obdélník ve výkresu (mm): x0 < x1, y0 < y1. */
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Plochy přes zóny všech panelů výkresu (v pořadí, pozdější nahoře). */
export function elevationRegions(model: Model, elevationId: Id): ElevationRegion[] {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return [];
  return elevationPanels(model, room, e.face, e.scale).flatMap((panel) =>
    panelRegions(room, panel).map((r) => {
      const a = toDrawing(panel, { x: r.span.u0, y: r.span.v0 });
      const b = toDrawing(panel, { x: r.span.u1, y: r.span.v1 });
      return {
        ...r,
        roomId: room.id,
        panel,
        wallId: panel.wallId as Id,
        side: panel.side as FaceSide,
        x0: Math.min(a.x, b.x),
        x1: Math.max(a.x, b.x),
        y0: Math.min(a.y, b.y),
        y1: Math.max(a.y, b.y),
      };
    }),
  );
}

export interface ElevationRegionHit {
  readonly region: ElevationRegion;
  /** Hrana pod kurzorem (tažení), nebo null = vnitřek (výběr, štětec). */
  readonly edge: RegionEdgeName | null;
}

/** Plocha v bodě `at` (mm výkresu): horní plocha vyhrává, hrana do `tol` (mm) má přednost před vnitřkem. */
export function elevationRegionAt(
  model: Model,
  elevationId: Id,
  at: Vec2,
  tol: number,
): ElevationRegionHit | null {
  const list = elevationRegions(model, elevationId).reverse();
  const near = (r: ElevationRegion) =>
    at.x >= r.x0 - tol && at.x <= r.x1 + tol && at.y >= r.y0 - tol && at.y <= r.y1 + tol;
  for (const r of list.filter(near)) {
    const d: [RegionEdgeName, number][] = [
      ['u0', Math.abs(at.x - r.x0)],
      ['u1', Math.abs(at.x - r.x1)],
      ['v0', Math.abs(at.y - r.y0)],
      ['v1', Math.abs(at.y - r.y1)],
    ];
    const best = d.filter(([, v]) => v <= tol).sort((a, b) => a[1] - b[1])[0];
    if (best) return { region: r, edge: best[0] };
  }
  const inside = list.find((r) => at.x >= r.x0 && at.x <= r.x1 && at.y >= r.y0 && at.y <= r.y1);
  return inside ? { region: inside, edge: null } : null;
}

/** Panel stěny výkresu, do kterého padne bod `at` (mm výkresu). */
export function wallPanelAt(model: Model, elevationId: Id, at: Vec2): RoomElevationPanel | null {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return null;
  return (
    elevationPanels(model, room, e.face, e.scale).find((p) => {
      const q = toPlane(p, at);
      const b = p.box;
      return p.place === 'wall' && q.x >= b.u0 - 1 && q.x <= b.u1 + 1 && q.y >= b.v0 - 1 && q.y <= b.v1 + 1;
    }) ?? null
  );
}

/** Bod výkresu → přichycený bod roviny panelu (oříznutý na panel); `skip` = plocha, která se táhne. */
export function snapOnPanel(
  room: Room,
  p: RoomElevationPanel,
  at: Vec2,
  tol: number,
  skip?: string,
): SnappedOrigin {
  const q = toPlane(p, at);
  const b = p.box;
  const clamped = { x: Math.min(b.u1, Math.max(b.u0, q.x)), y: Math.min(b.v1, Math.max(b.v0, q.y)) };
  if (tol <= 0) return { point: clamped, u: null, v: null };
  return snapOrigin(originSnaps(room, p, skip), clamped, tol);
}

const face = (roomId: Id, p: RoomElevationPanel) => ({
  roomId,
  wallId: p.wallId as Id,
  side: p.side as FaceSide,
  ...(panelRun(p) && { run: panelRun(p) }),
});

/** Horní hrana: u stropu `null` (plocha jde se stropem). */
const topOf = (p: RoomElevationPanel, v: number) => (v >= p.box.v1 - 0.5 ? null : Math.round(v));

/** Parametry covering.addRegion pro obdélník z bodu `a` do `b` (mm výkresu) na panelu stěny. */
export function rectRegionParams(roomId: Id, p: RoomElevationPanel, a: Vec2, b: Vec2) {
  const [u0, u1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [v0, v1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return { ...face(roomId, p), u0: Math.round(u0), u1: Math.round(u1), v0: Math.round(v0), v1: topOf(p, v1) };
}

/** Parametry covering.addRegion pro svislé dělení v `u`: plocha od dělení k bližšímu konci, na celou výšku. */
export function splitRegionParams(roomId: Id, p: RoomElevationPanel, u: number) {
  const end = u >= (p.box.u0 + p.box.u1) / 2 - 0.5;
  const [u0, u1] = end ? [u, p.box.u1] : [p.box.u0, u];
  return { ...face(roomId, p), u0: Math.round(u0), u1: Math.round(u1), v0: 0, v1: null };
}

/** Parametry covering.updateRegion po přetažení hrany `edge` plochy na bod roviny `q`. */
export function dragRegionParams(r: ElevationRegion, edge: RegionEdgeName, q: Vec2) {
  const base = { roomId: r.roomId, wallId: r.wallId, side: r.side, regionId: r.region.id };
  if (edge === 'u0' || edge === 'u1') return { ...base, [edge]: Math.round(q.x) };
  if (edge === 'v0') return { ...base, v0: Math.max(0, Math.round(q.y)) };
  return { ...base, v1: topOf(r.panel, q.y) };
}
