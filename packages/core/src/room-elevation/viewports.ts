// Výřezy výkresu obkladu (fronta PR1210-2; Revit / Archicad: pohledy na listu jdou přetáhnout): každý
// panel (pohled na stěnu, podlaha, strop), legenda a orientační půdorys je samostatný výřez. Poloha =
// automatické rozmístění + uložený posun `RoomElevation.offsets[klíč]`. Panely s posunem vrací `viewPanels`
// – kresba, úchyty počátku, zóny i dělení tak sedí na stejném místě.
import type { Primitive } from '../drawing/primitives.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { elevationPanels, toDrawing, type RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';

/** Klíče výřezů mimo panely. */
export const LEGEND_KEY = 'legend';
export const PLAN_KEY = 'plan';

export interface ViewportBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface ElevationViewport {
  /** Klíč panelu (`wallId:strana/úsek`, `floor`, `ceiling`), `legend` nebo `plan`. */
  readonly key: string;
  readonly kind: 'panel' | 'legend' | 'plan';
  /** Popis pro člověka: „Pohled A“, „Podlaha“, „Strop“, „Legenda“, „Orientační půdorys“. */
  readonly label: string;
  /** Rozsah ve výkrese (i s kótami a nadpisem). */
  readonly box: ViewportBox;
}

/** Uložený posun výřezu (mm výkresu). */
export const viewOffset = (e: RoomElevation, key: string): Vec2 => e.offsets?.[key] ?? { x: 0, y: 0 };

/** Panely s posunem podle `offsets`. */
export function shiftPanels(e: RoomElevation, panels: readonly RoomElevationPanel[]): RoomElevationPanel[] {
  if (!e.offsets) return [...panels];
  return panels.map((p) => {
    const o = viewOffset(e, p.key);
    return o.x || o.y ? { ...p, dx: p.dx + o.x, dy: p.dy + o.y } : p;
  });
}

/** Panely pohledu tak, jak leží ve výkrese (s ručními posuny výřezů). */
export function viewPanels(model: Model, room: Room, e: RoomElevation): RoomElevationPanel[] {
  return shiftPanels(e, elevationPanels(model, room, e.face, e.scale));
}

/** Rozsah primitiv (null = prázdné). */
export function viewportBoundsOf(prims: readonly Primitive[]): ViewportBox | null {
  const pts = prims.flatMap((p) => (p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon));
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Popis výřezu panelu. */
export const panelLabel = (p: RoomElevationPanel): string =>
  p.place === 'wall' ? `Pohled ${p.mark}` : p.place === 'floor' ? 'Podlaha' : 'Strop';

/** Posune primitiva výřezu o `o` (texty, čáry, výplně, šrafy i s počátkem rastru). */
export function movePrimitives(prims: readonly Primitive[], o: Vec2): Primitive[] {
  if (!o.x && !o.y) return [...prims];
  const m = (p: Vec2) => add(p, o);
  return prims.map((p): Primitive => {
    if (p.kind === 'text') return { ...p, at: m(p.at) };
    if (p.kind === 'line') return { ...p, points: p.points.map(m) };
    if (p.kind === 'fill') return { ...p, polygon: p.polygon.map(m) };
    const curves = p.curves?.map((c) => c.map(m));
    return { ...p, polygon: p.polygon.map(m), origin: m(p.origin), ...(curves && { curves }) };
  });
}

/** Obsah panelu ve výkrese (plocha stěny / podlahy / stropu bez kót a nadpisu). */
export function panelContent(p: RoomElevationPanel): ViewportBox {
  const a = toDrawing(p, { x: p.box.u0, y: p.box.v0 });
  const b = toDrawing(p, { x: p.box.u1, y: p.box.v1 });
  return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
}

const inside = (b: ViewportBox, q: Vec2, pad = 0) =>
  q.x >= b.x0 - pad && q.x <= b.x1 + pad && q.y >= b.y0 - pad && q.y <= b.y1 + pad;

/**
 * Výřez, který jde v bodě `at` (výkres) chytit a táhnout: legenda a půdorys kdekoli, pohled jen za okraj
 * s kótami a nadpisem (obsah panelu patří zónám a dílům). `pad` = tolerance kolem výřezu (mm výkresu).
 */
export function grabViewport(
  viewports: readonly ElevationViewport[],
  panels: readonly RoomElevationPanel[],
  at: Vec2,
  pad = 0,
): ElevationViewport | null {
  for (const v of viewports) {
    if (!inside(v.box, at, pad)) continue;
    const p = v.kind === 'panel' ? panels.find((x) => x.key === v.key) : undefined;
    if (p && inside(panelContent(p), at)) continue;
    return v;
  }
  return null;
}
