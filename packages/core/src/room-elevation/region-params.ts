// Parametry příkazů dělení ploch z myši (návrh dělení ploch 3.3, D3b): nástroj Dělit, obdélník Plocha a tah
// dělicí čáry – na líci, podlaze i stropu (vyčleněno z regions.ts, velikost souboru, základ 33).
import { cellAt } from '../division/cells.ts';
import { rebindAt } from '../division/edit.ts';
import { partRects, rectsBox, runLayout } from '../division/layout.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { FaceSide } from '../covering/types.ts';
import { freeDragPts } from './free-drag.ts';
import { panelDivision, panelExtent, panelLayout, panelRun, panelSurface } from './panel-parts.ts';
import type { RoomElevationPanel } from './panels.ts';
import type { ElevationDividerHit } from './regions.ts';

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
