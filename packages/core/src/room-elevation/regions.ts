// Dělení ploch ve výkresu obkladu (návrh dělení ploch 3.3; dřív plochy přes zóny, krok C 2026-12-07):
// kde díly leží ve výkresu, co je pod kurzorem (díl, buňka zóny, dělicí čára) a parametry příkazů pro
// nástroj Dělit, obdélník (Plocha) a tažení čáry – s přichycením k rohům, otvorům, hranám zón a dílů
// (stejné body jako počátek spárořezu). Okno aplikace jen převede myš do mm výkresu a spustí příkaz.
import { cellAt } from '../division/cells.ts';
import { divisionFor } from '../division/data.ts';
import { runExtent } from '../division/extent.ts';
import { partRects, rectsBox, runLayout } from '../division/layout.ts';
import type { DivisionPart } from '../division/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { faceKey, type FaceSide } from '../covering/types.ts';
import { originSnaps, snapOrigin, type SnappedOrigin } from './origin-snaps.ts';
import { toPlane } from './origins.ts';
import { panelBoundaries, panelLayout, panelParts, panelRun, type PanelBoundary } from './panel-parts.ts';
import { elevationPanels, toDrawing, type RoomElevationPanel } from './panels.ts';

/** Obdélník ve výkresu (mm): x0 < x1, y0 < y1. */
export interface DrawingRect {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

export interface ElevationPart {
  readonly roomId: Id;
  readonly panel: RoomElevationPanel;
  readonly wallId: Id;
  readonly side: FaceSide;
  /** Plocha dělení (`wallId:strana`). */
  readonly surface: string;
  readonly part: DivisionPart;
  /** Políčka dílu ve výkresu. */
  readonly rects: readonly DrawingRect[];
}

function toRect(p: RoomElevationPanel, r: { u0: number; u1: number; v0: number; v1: number }): DrawingRect {
  const a = toDrawing(p, { x: r.u0, y: r.v0 });
  const b = toDrawing(p, { x: r.u1, y: r.v1 });
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
}

const inside = (r: DrawingRect, at: Vec2, tol = 0) =>
  at.x >= r.x0 - tol && at.x <= r.x1 + tol && at.y >= r.y0 - tol && at.y <= r.y1 + tol;

function roomOfElevation(model: Model, elevationId: Id) {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  return e && room ? { e, room } : null;
}

/** Díly dělení všech panelů výkresu (v pořadí dělení). */
export function elevationParts(model: Model, elevationId: Id): ElevationPart[] {
  const x = roomOfElevation(model, elevationId);
  if (!x) return [];
  return elevationPanels(model, x.room, x.e.face, x.e.scale).flatMap((panel) =>
    panelParts(x.room, panel).map((pp) => ({
      roomId: x.room.id,
      panel,
      wallId: panel.wallId as Id,
      side: panel.side as FaceSide,
      surface: faceKey(panel.wallId as Id, panel.side as FaceSide),
      part: pp.part,
      rects: pp.rects.map((r) => toRect(panel, r)),
    })),
  );
}

/** Díl v bodě `at` (mm výkresu), nebo null. */
export function elevationPartAt(model: Model, elevationId: Id, at: Vec2): ElevationPart | null {
  return elevationParts(model, elevationId).find((x) => x.rects.some((r) => inside(r, at))) ?? null;
}

export interface ElevationDividerHit {
  readonly roomId: Id;
  readonly panel: RoomElevationPanel;
  readonly surface: string;
  readonly boundary: PanelBoundary;
}

/** Dělicí čára (hranice dílu, ne hranice zóny) do `tol` (mm výkresu) od bodu `at`. */
export function elevationDividerAt(
  model: Model,
  elevationId: Id,
  at: Vec2,
  tol: number,
): ElevationDividerHit | null {
  const x = roomOfElevation(model, elevationId);
  if (!x) return null;
  let best: { hit: ElevationDividerHit; d: number } | null = null;
  for (const panel of elevationPanels(model, x.room, x.e.face, x.e.scale)) {
    if (panel.place !== 'wall') continue;
    const q = toPlane(panel, at);
    for (const b of panelBoundaries(x.room, panel)) {
      if (!b.id.startsWith('d')) continue;
      const [along, across] = b.dir === 'v' ? [q.y, q.x] : [q.x, q.y];
      const d = Math.abs(across - b.pos);
      if (d > tol || along < b.a - tol || along > b.b + tol || (best && best.d <= d)) continue;
      const surface = faceKey(panel.wallId as Id, panel.side as FaceSide);
      best = { hit: { roomId: x.room.id, panel, surface, boundary: b }, d };
    }
  }
  return best?.hit ?? null;
}

/** Panel stěny výkresu, do kterého padne bod `at` (mm výkresu). */
export function wallPanelAt(model: Model, elevationId: Id, at: Vec2): RoomElevationPanel | null {
  const x = roomOfElevation(model, elevationId);
  if (!x) return null;
  return (
    elevationPanels(model, x.room, x.e.face, x.e.scale).find((p) => {
      const q = toPlane(p, at);
      const b = p.box;
      return p.place === 'wall' && q.x >= b.u0 - 1 && q.x <= b.u1 + 1 && q.y >= b.v0 - 1 && q.y <= b.v1 + 1;
    }) ?? null
  );
}

/** Bod výkresu → přichycený bod roviny panelu (oříznutý na panel); `skip` = čára, která se táhne. */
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

/** Parametry covering.addRegion pro obdélník z bodu `a` do `b` (rovina panelu) na panelu stěny. */
export function rectRegionParams(roomId: Id, p: RoomElevationPanel, a: Vec2, b: Vec2) {
  const [u0, u1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [v0, v1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return { ...face(roomId, p), u0: Math.round(u0), u1: Math.round(u1), v0: Math.round(v0), v1: topOf(p, v1) };
}

/**
 * Parametry covering.divide pro nástroj Dělit: čára `dir` přes díl nebo buňku pod bodem `q` (rovina panelu),
 * v jeho poloze; `surface` = přes celou plochu (Shift). `part` omezí dělení na vybraný díl.
 */
export function divideParams(
  roomId: Id,
  p: RoomElevationPanel,
  dir: 'v' | 'h',
  q: Vec2,
  o: { surface?: boolean; part?: string } = {},
) {
  const at = { u: Math.round(q.x), v: Math.round(q.y) };
  return {
    roomId,
    surface: faceKey(p.wallId as Id, p.side as FaceSide),
    ...(panelRun(p) && { run: panelRun(p) }),
    ...(o.part ? { part: o.part } : {}),
    at,
    dir,
    ...(o.surface && { extent: 'surface' as const }),
  };
}

/** Parametry covering.moveDivider po přetažení čáry na bod roviny `q` (vazba čáry zůstane). */
export function moveDividerParams(model: Model, hit: ElevationDividerHit, q: Vec2) {
  const room = model.rooms[hit.roomId];
  const d =
    room && hit.panel.wallId && hit.panel.side
      ? divisionFor(room, hit.panel.wallId, hit.panel.side).dividers.find((x) => x.id === hit.boundary.id)
      : undefined;
  const from = d?.at.from ?? (hit.boundary.dir === 'v' ? 'start' : 'floor');
  const pos = hit.boundary.dir === 'v' ? q.x : q.y;
  const len = from === 'end' ? hit.panel.box.u1 : from === 'ceiling' ? hit.panel.box.v1 : 0;
  const dist = Math.max(0, Math.round(len ? len - pos : pos));
  return { roomId: hit.roomId, surface: hit.surface, dividerId: hit.boundary.id, d: dist, from };
}

/** Buňka zóny (bez dílu) v bodě `q` roviny panelu: podpis a zóna, nebo null. */
export function panelCellAt(
  room: Room,
  p: RoomElevationPanel,
  q: Vec2,
): { cell: string; zone: number } | null {
  const l = panelLayout(room, p);
  if (!l) return null;
  const k = cellAt(l.grid, q.x, q.y);
  const c = k >= 0 && l.owner[k] === null ? l.grid.cells[k] : undefined;
  return c ? { cell: c.key, zone: c.zone } : null;
}

/**
 * Obálka cíle nástroje Dělit v bodě `q` roviny panelu (náhled čáry): díl pod bodem, jinak buňka zóny;
 * `surface` = celý panel (Shift). Null mimo panel stěny.
 */
export function divideTargetBox(
  room: Room,
  p: RoomElevationPanel,
  q: Vec2,
  surface = false,
): { u0: number; u1: number; v0: number; v1: number } | null {
  if (p.place !== 'wall' || !p.wallId || !p.side) return null;
  if (surface) return { u0: p.box.u0, u1: p.box.u1, v0: p.box.v0, v1: p.box.v1 };
  const l =
    panelLayout(room, p) ??
    runLayout(
      divisionFor(room, p.wallId, p.side),
      panelRun(p),
      runExtent(room, p.wallId, p.side, p.box.u1, p.box.v0, p.box.v1),
    );
  const k = cellAt(l.grid, q.x, q.y);
  const owner = l.owner[k];
  const c = l.grid.cells[k];
  if (!c) return null;
  return rectsBox(owner ? partRects(l, owner) : c.rects);
}
