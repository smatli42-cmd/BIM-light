// Pohled na okno / dveře (editor okna, výpis, katalog okna-dveře 18): obrysy v rovině okna (x, z) při
// pohledu ze strany otvírání – stavební otvor, rám, sloupky, křídla, sklo a značky otvírání (rozhodnutí
// uživatele 2026-12-11, opačně než ČSN 01 3420: čáry z rohů u pantů, vrchol u kliky – sklopné vrcholem
// nahoru, vyklápěcí dolů, posuvné šipka). Pohled zvenku
// je zrcadlený a značky čárkovaně (otvírání dovnitř) – to udělá volající podle `outside`.
import type { Vec2 } from '../geometry/index.ts';
import { hasSash, slides, type GridPanel, type GridPath, type GridRect } from '../panel-grid/types.ts';
import type { GridLayout } from '../panel-grid/layout.ts';
import { frameInner, frameOuter, openingShape, sashInner, shapedGrid, viewedType } from './outline.ts';
import type { WindowType } from './types.ts';

export type ElevationRole = 'otvor' | 'rám' | 'sloupek' | 'křídlo' | 'sklo' | 'otvírání';

export interface ElevationLine {
  readonly role: ElevationRole;
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

export interface ElevationPanel {
  readonly path: GridPath;
  readonly rect: GridRect;
  readonly polygon: readonly Vec2[];
  readonly panel: GridPanel;
}

export interface Elevation {
  readonly width: number;
  readonly height: number;
  readonly lines: readonly ElevationLine[];
  /** Pole pro klik (výběr, dělení). */
  readonly panels: readonly ElevationPanel[];
  /** Sloupky a příčky (výběr). */
  readonly bars: readonly { readonly path: GridPath; readonly index: number; readonly rect: GridRect }[];
  /** Dělení s hranicemi dílů (tažení sloupku / štulpu / příčky, i bez sloupku). */
  readonly splits: GridLayout['splits'];
}

const bounds = (pts: readonly Vec2[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  z0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  z1: Math.max(...pts.map((p) => p.y)),
});

const open = (role: ElevationRole, ...points: Vec2[]): ElevationLine => ({ role, points, closed: false });

/** Značky otvírání pole v obdélníku světlosti křídla. */
export function operationSymbol(panel: GridPanel, inner: readonly Vec2[]): ElevationLine[] {
  const b = bounds(inner);
  const xm = (b.x0 + b.x1) / 2;
  const zm = (b.z0 + b.z1) / 2;
  const hinge = panel.hinge === 'left' ? b.x0 : b.x1;
  const handle = panel.hinge === 'left' ? b.x1 : b.x0;
  // Čáry vycházejí z rohů u pantů, vrchol uprostřed protější strany (STAV-okna-dvere 42).
  const side = open('otvírání', { x: hinge, y: b.z0 }, { x: handle, y: zm }, { x: hinge, y: b.z1 });
  const tilt = open('otvírání', { x: b.x0, y: b.z0 }, { x: xm, y: b.z1 }, { x: b.x1, y: b.z0 });
  const top = open('otvírání', { x: b.x0, y: b.z1 }, { x: xm, y: b.z0 }, { x: b.x1, y: b.z1 });
  const pivot = [
    open('otvírání', { x: b.x0, y: b.z1 }, { x: xm, y: zm }, { x: b.x1, y: b.z1 }),
    open('otvírání', { x: b.x0, y: b.z0 }, { x: xm, y: zm }, { x: b.x1, y: b.z0 }),
  ];
  switch (panel.op) {
    case 'turn':
    case 'door':
      return [side];
    case 'tilt':
      return [tilt];
    case 'tilt-turn':
      return [side, tilt];
    case 'top-hung':
      return [top];
    case 'pivot':
      return pivot;
    case 'pivot-top-hung':
      return [top, ...pivot];
    default:
      if (!slides(panel.op)) return [];
  }
  const dir = panel.hinge === 'right' ? 1 : -1;
  const len = (b.x1 - b.x0) * 0.3;
  const tip = { x: xm + (dir * len) / 2, y: zm };
  const head = Math.min(80, len / 3);
  return [
    open('otvírání', { x: xm - (dir * len) / 2, y: zm }, tip),
    open('otvírání', { x: tip.x - dir * head, y: zm + head / 2 }, tip, {
      x: tip.x - dir * head,
      y: zm - head / 2,
    }),
  ];
}

/** Pohled na typ (případně zrcadlený jako instance). */
export function windowElevation(type: WindowType, mirror = false): Elevation {
  const v = viewedType(type, mirror);
  const grid = shapedGrid(v);
  const closed = (role: ElevationRole, points: readonly Vec2[]): ElevationLine => ({
    role,
    points,
    closed: true,
  });
  const lines: ElevationLine[] = [
    closed('otvor', openingShape(v)),
    closed('rám', frameOuter(v)),
    closed('rám', frameInner(v)),
    ...grid.bars.map((b) => closed('sloupek', b.polygon)),
  ];
  for (const sp of grid.panels) {
    const sash = hasSash(sp.panel.op) && type.frame.sash > 0 && sp.panel.fill !== 'solid';
    const inner = sash ? sashInner(sp.polygon, type.frame.sash) : sp.polygon;
    if (sash) lines.push(closed('křídlo', sp.polygon));
    lines.push(closed(sp.panel.fill === 'glass' ? 'sklo' : 'křídlo', inner));
    lines.push(...operationSymbol(sp.panel, inner));
  }
  return {
    width: type.width,
    height: type.height,
    lines,
    panels: grid.panels.map((p) => ({ path: p.path, rect: p.rect, polygon: p.polygon, panel: p.panel })),
    bars: grid.layout.bars.map((b) => ({ path: b.path, index: b.index, rect: b.rect })),
    splits: grid.layout.splits,
  };
}
