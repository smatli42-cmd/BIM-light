// Obrysy okna v rovině pohledu ze strany otvírání (x zleva, z od spodku otvoru, mm): stavební otvor,
// rám (otvor − spára), světlost rámu a pole mřížky ořezaná tvarem. Zrcadlení instance (levé ↔ pravé)
// se uplatní tady – kresba, 3D i výpis pracují už se zrcadlenou mřížkou.
import type { Vec2 } from '../geometry/index.ts';
import { mirrorGrid } from '../panel-grid/edit.ts';
import { layoutGrid, type GridLayout } from '../panel-grid/layout.ts';
import { hasSash, type GridNode, type GridRect } from '../panel-grid/types.ts';
import { clipConvex, insetConvex, isBottomEdge, rectPolygon, shapeOutline } from './shape.ts';
import type { WindowShape, WindowType } from './types.ts';

export const mirrorShape = (s: WindowShape): WindowShape =>
  s.kind === 'slope' ? { ...s, high: s.high === 'left' ? 'right' : 'left' } : s;

/** Typ, jak ho vidí instance (zrcadlená mřížka a tvar). */
export interface ViewedType {
  readonly type: WindowType;
  readonly width: number;
  readonly height: number;
  readonly shape: WindowShape;
  readonly grid: GridNode;
}

export function viewedType(
  type: WindowType,
  mirror: boolean,
  width = type.width,
  height = type.height,
): ViewedType {
  return {
    type,
    width,
    height,
    shape: mirror ? mirrorShape(type.shape) : type.shape,
    grid: mirror ? mirrorGrid(type.grid) : type.grid,
  };
}

/** Obrys stavebního otvoru. */
export const openingShape = (v: ViewedType): Vec2[] =>
  shapeOutline(v.shape, { x0: 0, z0: 0, x1: v.width, z1: v.height });

/**
 * Vnější obrys rámu = obrys otvoru: rám se kreslí přímo na ostění bez připojovací spáry (pokyn uživatele
 * 2026-11-30 – spára se do výkresu nedává). Spára typu zůstává údajem pro rozměr rámu ve výpisu.
 */
export const frameOuter = (v: ViewedType): Vec2[] => openingShape(v);

/** Má rám spodní příčku? U dveří ne (práh je zvlášť). */
export const hasBottomFrame = (v: ViewedType): boolean => v.type.kind !== 'door';

/** Světlost rámu (vnitřní obrys rámu, stejný počet bodů jako vnější). */
export function frameInner(v: ViewedType): Vec2[] {
  const outer = frameOuter(v);
  const fw = v.type.frame.width;
  return insetConvex(outer, (i) => (!hasBottomFrame(v) && isBottomEdge(outer, i) ? 0 : fw));
}

const boundsOf = (pts: readonly Vec2[]): GridRect => ({
  x0: Math.min(...pts.map((p) => p.x)),
  z0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  z1: Math.max(...pts.map((p) => p.y)),
});

export interface ShapedPanel {
  readonly path: readonly number[];
  readonly polygon: Vec2[];
  readonly rect: GridRect;
  readonly panel: GridLayout['panels'][number]['panel'];
}

export interface ShapedGrid {
  readonly inner: Vec2[];
  readonly panels: readonly ShapedPanel[];
  /** Sloupky a příčky ořezané tvarem. */
  readonly bars: readonly { readonly polygon: Vec2[]; readonly dir: 'cols' | 'rows' }[];
  readonly layout: GridLayout;
}

/** Pole a sloupky mřížky ve světlosti rámu, ořezané tvarem okna. */
export function shapedGrid(v: ViewedType): ShapedGrid {
  const inner = frameInner(v);
  const layout = layoutGrid(v.grid, boundsOf(inner), v.type.frame.width);
  const panels = layout.panels
    .map((p) => ({
      path: p.path,
      rect: p.rect,
      panel: p.panel,
      polygon: clipConvex(rectPolygon(p.rect), inner),
    }))
    .filter((p) => p.polygon.length >= 3);
  const bars = layout.bars
    .map((b) => ({ dir: b.dir, polygon: clipConvex(rectPolygon(b.rect), inner) }))
    .filter((b) => b.polygon.length >= 3);
  return { inner, panels, bars, layout };
}

/** Rám křídla a sklo pole: vnější obrys křídla = pole, vnitřní = zúžené o profil křídla. */
export function sashInner(polygon: readonly Vec2[], sash: number): Vec2[] {
  return insetConvex(polygon, () => sash);
}

/** Obrysy, které jsou na okně v pohledu vidět: rám, sloupky, křídla a sklo (fasáda, řez i obrázek ve výpisu). */
export function viewRings(v: ViewedType): Vec2[][] {
  const grid = shapedGrid(v);
  const { sash } = v.type.frame;
  const rings: Vec2[][] = [frameOuter(v), frameInner(v), ...grid.bars.map((b) => b.polygon)];
  for (const { panel, polygon } of grid.panels)
    if (hasSash(panel.op) && sash > 0 && panel.fill !== 'solid')
      rings.push(polygon, sashInner(polygon, sash));
    else rings.push(polygon);
  return rings;
}
