// Dělení ploch ve výkresu obkladu (návrh dělení ploch 3.3; dřív plochy přes zóny, krok C 2026-12-07):
// kde díly leží ve výkresu, co je pod kurzorem (díl, buňka zóny, dělicí čára) a parametry příkazů pro
// nástroj Dělit, obdélník (Plocha) a tažení čáry – s přichycením k rohům, otvorům, hranám zón a dílů
// (stejné body jako počátek spárořezu). Okno aplikace jen převede myš do mm výkresu a spustí příkaz.
import { cellAt, tileRing } from '../division/cells.ts';
import { rebindAt } from '../division/edit.ts';
import { freeDragPts } from './free-drag.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { partRects, rectsBox, runLayout } from '../division/layout.ts';
import type { DivisionPart } from '../division/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { FaceSide } from '../covering/types.ts';
import { bounds } from '../covering/tiling.ts';
import {
  originSnaps,
  snapOrigin,
  type OriginSnap,
  type OriginSnaps,
  type SnappedOrigin,
} from './origin-snaps.ts';
import { toPlane } from './origins.ts';
import {
  panelBoundaries,
  panelDivision,
  panelExtent,
  panelLayout,
  panelParts,
  panelRun,
  panelSurface,
  type PanelBoundary,
} from './panel-parts.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import { viewPanels } from './viewports.ts';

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
  /** Líc stěny (u podlahy a stropu chybí, D3b). */
  readonly wallId?: Id;
  readonly side?: FaceSide;
  /** Plocha dělení (`wallId:strana`, `floor`, `ceiling`). */
  readonly surface: string;
  readonly part: DivisionPart;
  /** Políčka dílu ve výkresu (obálky). */
  readonly rects: readonly DrawingRect[];
  /** Obrysy políček ve výkresu (u šikmé čáry mnohoúhelníky). */
  readonly rings: readonly (readonly Vec2[])[];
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

/** Panely, na kterých jde vybírat a dělit myší: líce stěn, s `flats` i podlaha a strop (D3b). */
const editable = (p: RoomElevationPanel, flats: boolean) => p.place === 'wall' || flats;

/** Díly panelu `panel` místnosti (rovina → výkres podle panelu; v půdorysu je panel podlahy bez posunu). */
export function panelPartsOf(roomId: Id, room: Room, panel: RoomElevationPanel): ElevationPart[] {
  return panelParts(room, panel).map((pp) => ({
    roomId,
    panel,
    ...(panel.place === 'wall' && { wallId: panel.wallId as Id, side: panel.side as FaceSide }),
    surface: panelSurface(panel),
    part: pp.part,
    rects: pp.rects.map((r) => toRect(panel, r)),
    rings: pp.rects.map((r) => tileRing(r).map((q) => toDrawing(panel, q))),
  }));
}

/** Díly dělení všech panelů výkresu (v pořadí dělení); `flats` = i podlaha a strop (D3b, přepínač). */
export function elevationParts(model: Model, elevationId: Id, flats = false): ElevationPart[] {
  const x = roomOfElevation(model, elevationId);
  if (!x) return [];
  return viewPanels(model, x.room, x.e)
    .filter((panel) => editable(panel, flats))
    .flatMap((panel) => panelPartsOf(x.room.id, x.room, panel));
}

/** Díl ze seznamu, do jehož políčka padne bod `at` (mm výkresu), nebo null. */
export function partUnder(parts: readonly ElevationPart[], at: Vec2): ElevationPart | null {
  return (
    parts.find((x) =>
      x.rings.some((ring, k) => {
        const r = x.rects[k];
        return !!r && inside(r, at) && (ring.length === 4 || pointInPolygon(at, ring));
      }),
    ) ?? null
  );
}

/** Díl v bodě `at` (mm výkresu), nebo null; `flats` = i podlaha a strop. */
export function elevationPartAt(
  model: Model,
  elevationId: Id,
  at: Vec2,
  flats = false,
): ElevationPart | null {
  return partUnder(elevationParts(model, elevationId, flats), at);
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
  flats = false,
): ElevationDividerHit | null {
  const x = roomOfElevation(model, elevationId);
  if (!x) return null;
  const panels = viewPanels(model, x.room, x.e).filter((p) => editable(p, flats));
  return dividerUnder(x.room, panels, at, tol);
}

/** Nejbližší dělicí čára panelů `panels` do `tol` od bodu `at` (mm výkresu). */
export function dividerUnder(
  room: Room,
  panels: readonly RoomElevationPanel[],
  at: Vec2,
  tol: number,
): ElevationDividerHit | null {
  let best: { hit: ElevationDividerHit; d: number } | null = null;
  for (const panel of panels) {
    const q = toPlane(panel, at);
    for (const b of panelBoundaries(room, panel)) {
      if (!b.id.startsWith('d')) continue;
      const d = segDistance(q, b.p, b.q);
      if (d > tol || (best && best.d <= d)) continue;
      best = { hit: { roomId: room.id, panel, surface: panelSurface(panel), boundary: b }, d };
    }
  }
  return best?.hit ?? null;
}

/** Vzdálenost bodu od úsečky a–b. */
function segDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const n = dx * dx + dy * dy;
  const t = n ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Panel výkresu, do kterého padne bod `at` (mm výkresu): stěna, s `flats` i podlaha a strop (D3b). */
export function editPanelAt(
  model: Model,
  elevationId: Id,
  at: Vec2,
  flats = false,
): RoomElevationPanel | null {
  const x = roomOfElevation(model, elevationId);
  if (!x) return null;
  return (
    viewPanels(model, x.room, x.e).find((p) => {
      const q = toPlane(p, at);
      const b = p.box;
      return editable(p, flats) && q.x >= b.u0 - 1 && q.x <= b.u1 + 1 && q.y >= b.v0 - 1 && q.y <= b.v1 + 1;
    }) ?? null
  );
}

/** Panel stěny výkresu, do kterého padne bod `at` (mm výkresu). */
export const wallPanelAt = (model: Model, elevationId: Id, at: Vec2): RoomElevationPanel | null =>
  editPanelAt(model, elevationId, at, false);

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
  const base = originSnaps(room, p, skip);
  const j = jointSnaps(p, clamped);
  return snapOrigin({ u: [...base.u, ...j.u], v: [...base.v, ...j.v] }, clamped, tol);
}

/**
 * Spáry celých dlaždic plochy pod bodem `q` (etapa D2: dělicí čára do spáry, ne přes dlaždici – ViSoft
 * „osa spáry“): svislé spáry jako u, vodorovné jako v. Bodům panelu (rohy, otvory) dávají přednost.
 */
function jointSnaps(p: RoomElevationPanel, q: Vec2): OriginSnaps {
  const u: OriginSnap[] = [];
  const v: OriginSnap[] = [];
  for (const t of p.tilings) {
    const b = bounds(t.polygons);
    if (q.x < b.u0 || q.x > b.u1 || q.y < b.v0 || q.y > b.v1) continue;
    for (const s of t.layout.joints) {
      if (Math.abs(s.a.x - s.b.x) < 0.5) u.push({ value: s.a.x, label: 'spára' });
      else if (Math.abs(s.a.y - s.b.y) < 0.5) v.push({ value: s.a.y, label: 'spára' });
    }
  }
  return { u, v };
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
    surface: panelSurface(p),
    ...(panelRun(p) && { run: panelRun(p) }),
    ...(o.part ? { part: o.part } : {}),
    at,
    dir,
    ...(o.surface && { extent: 'surface' as const }),
  };
}

/**
 * Parametry covering.moveDivider po přetažení čáry na bod roviny `q` (vazba čáry zůstane); šikmá čára se
 * posune celá o `q − start` (oba body, každý se svou vazbou).
 */
export function moveDividerParams(model: Model, hit: ElevationDividerHit, q: Vec2, start?: Vec2) {
  const room = model.rooms[hit.roomId];
  const p = hit.panel;
  const d = room ? panelDivision(room, p)?.dividers.find((x) => x.id === hit.boundary.id) : undefined;
  const base = { roomId: hit.roomId, surface: hit.surface, dividerId: hit.boundary.id };
  const ext = room ? panelExtent(room, p) : undefined;
  if (d?.dir === 'free' && d.pts && ext) {
    const s0 = start ?? q;
    // Přímka by z líce vyjela: čára zůstane, kde byla.
    return { ...base, pts: freeDragPts(d.pts, ext, q.x - s0.x, q.y - s0.y) ?? d.pts };
  }
  const from = d?.at.from ?? (hit.boundary.dir === 'v' ? 'start' : 'floor');
  const pos = hit.boundary.dir === 'v' ? q.x : q.y;
  const dist = ext ? rebindAt(pos, ext, from) : Math.round(pos);
  return { ...base, d: ['start', 'end', 'floor', 'ceiling'].includes(from) ? Math.max(0, dist) : dist, from };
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
 * `surface` = celý panel (Shift). Null u panelu bez plochy dělení (ostění).
 */
export function divideTargetBox(
  room: Room,
  p: RoomElevationPanel,
  q: Vec2,
  surface = false,
): { u0: number; u1: number; v0: number; v1: number } | null {
  const div = panelDivision(room, p);
  if (!div) return null;
  if (surface) return { u0: p.box.u0, u1: p.box.u1, v0: p.box.v0, v1: p.box.v1 };
  const l = panelLayout(room, p) ?? runLayout(div, panelRun(p), panelExtent(room, p));
  const k = cellAt(l.grid, q.x, q.y);
  const owner = l.owner[k];
  const c = l.grid.cells[k];
  if (!c) return null;
  return rectsBox(owner ? partRects(l, owner) : c.rects);
}
