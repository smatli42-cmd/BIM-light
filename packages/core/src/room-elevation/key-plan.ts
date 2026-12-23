// Orientační půdorys na výkrese obkladu (fronta PR1210-1; Revit Key Plan, Archicad orientační schéma):
// zjednodušený půdorys místnosti – jen stěny jednotnou výplní bez šrafy (sjednocené, oříznuté kousek za
// obrysem místnosti), u každého úseku líce písmeno pohledu a uprostřed razítko místnosti. Písmena se berou
// z panelů výkresu (`panel.mark`, `panel.planMark`) – jeden zdroj, nemohou se rozejít. Měřítko půdorysu je
// poloviční proti pohledům (1:25 → 1:50). Grafika přes funkci grafiky (look.ts), velikosti textu z papíru.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { clipRect, difference, rect, union, type PlanePolygon } from '../covering/polygon.ts';
import { boundingShapes, boundingWalls } from '../room/bounding.ts';
import { stampCenter, stampLayout, stampLines } from '../room/draw.ts';
import { roomInfo } from '../room/queries.ts';
import { DEFAULT_ROOM_STAMP, stampFields } from '../room/stamp.ts';
import { simplePieces } from '../section/pieces.ts';
import { wallThicknesses } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { PanelCtx } from './draw-panel.ts';
import { strokeOf } from './look.ts';
import type { RoomElevationPanel } from './panels.ts';

/** Půdorys je v měřítku s dvojnásobným jmenovatelem (1:25 → 1:50). */
export const KEY_PLAN_RATIO = 2;
/** Odstup písmene od líce (mm na papíře). */
const MARK_GAP_MM = 4;

export interface KeyPlanGeometry {
  /** Stěny v souřadnicích modelu (sjednocené, oříznuté). */
  readonly walls: readonly PlanePolygon[];
  /** Rozsah (model) – levý dolní a pravý horní roh oříznutí. */
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Okraj oříznutí za obrysem = nejtlustší stěna místnosti (100–600 mm). */
function margin(c: PanelCtx, walls: readonly Wall[]): number {
  const t = walls.flatMap((w) => {
    const k = wallThicknesses(c.model, w);
    return [k.start, k.end];
  });
  return Math.min(600, Math.max(100, ...t));
}

/** Geometrie půdorysu; null = místnost nemá uzavřený obrys. */
export function keyPlanGeometry(c: PanelCtx, panels: readonly RoomElevationPanel[]): KeyPlanGeometry | null {
  const g = roomInfo(c.model, c.room);
  if (g.state !== 'ok' || !g.outline.length) return null;
  const walls = boundingWalls(c.model, c.room.storeyId, c.room.status, c.room.variant);
  const ids = new Set(panels.map((p) => p.wallId));
  const own = walls.filter((w) => ids.has(w.id));
  const m = margin(c, own);
  const xs = g.outline.map((p) => p.x);
  const ys = g.outline.map((p) => p.y);
  const [x0, y0, x1, y1] = [
    Math.min(...xs) - m,
    Math.min(...ys) - m,
    Math.max(...xs) + m,
    Math.max(...ys) + m,
  ];
  const sh = boundingShapes(c.model, walls, c.room.storeyId);
  const clipped = clipRect(union([], sh.solids), rect(x0, y0, x1, y1));
  return { walls: difference(clipped, sh.voids), x0, y0, x1, y1 };
}

/** Šířka a výška půdorysu ve výkrese. */
export const keyPlanSize = (k: KeyPlanGeometry) => ({
  w: (k.x1 - k.x0) / KEY_PLAN_RATIO,
  h: (k.y1 - k.y0) / KEY_PLAN_RATIO,
});

/** Kresba půdorysu s levým horním rohem v (left, top) výkresu. */
export function drawKeyPlan(
  c: PanelCtx,
  panels: readonly RoomElevationPanel[],
  k: KeyPlanGeometry,
  left: number,
  top: number,
): Primitive[] {
  const at = (p: Vec2): Vec2 => ({
    x: left + (p.x - k.x0) / KEY_PLAN_RATIO,
    y: top + (p.y - k.y1) / KEY_PLAN_RATIO,
  });
  const src = (role: string) => ({ elementId: c.view.id, role });
  const look = c.look.keyPlan;
  const out: Primitive[] = [];
  if (look.fillColor)
    for (const ring of k.walls.flatMap(simplePieces))
      out.push({
        kind: 'fill',
        polygon: ring.map(at),
        color: look.fillColor,
        transparency: look.transparency,
        source: src('orientační půdorys'),
      });
  const stroke = strokeOf(look, look.cutPen);
  for (const ring of k.walls.flatMap((p) => [p.outer, ...p.holes]))
    out.push({ kind: 'line', points: ring.map(at), closed: true, stroke, source: src('orientační půdorys') });
  return [...out, ...marks(c, panels, at), ...stamp(c, at)];
}

/** Písmena pohledů u líců (stejná jako nadpisy „Pohled A“). */
function marks(c: PanelCtx, panels: readonly RoomElevationPanel[], at: (p: Vec2) => Vec2): Primitive[] {
  const h = c.paper.roomNumberText;
  const d = (MARK_GAP_MM + h / 2) * c.scale;
  return panels.flatMap((p): Primitive[] => {
    if (!p.planMark || !p.mark) return [];
    const q = at(p.planMark.at);
    return [
      {
        kind: 'text',
        at: { x: q.x + p.planMark.inward.x * d, y: q.y + p.planMark.inward.y * d - 0.35 * h * c.scale },
        text: p.mark,
        heightMm: h,
        angle: 0,
        color: c.look.annotation.lineColor,
        source: { elementId: c.view.id, role: 'písmeno stěny' },
      },
    ];
  });
}

/** Razítko místnosti (údaje razítka stylu pohledu, jinak číslo, název, plocha). */
function stamp(c: PanelCtx, at: (p: Vec2) => Vec2): Primitive[] {
  const style = c.model.display.styles[c.view.styleId];
  const fields = style ? stampFields(style) : [...DEFAULT_ROOM_STAMP];
  const lines = stampLines(c.model, c.room, roomInfo(c.model, c.room), fields);
  const lay = stampLayout(lines, c.scale, c.paper);
  const center = at(stampCenter(c.room));
  return lines.map((l, i) => ({
    kind: 'text',
    at: { x: center.x, y: center.y + (lay.dy[i] ?? 0) },
    text: l.text,
    heightMm: l.number ? c.paper.roomNumberText : c.paper.roomText,
    angle: 0,
    ...(l.number && { bold: true }),
    color: c.look.room.lineColor,
    source: { elementId: c.room.id, role: l.number ? 'číslo místnosti' : 'razítko místnosti' },
  }));
}
