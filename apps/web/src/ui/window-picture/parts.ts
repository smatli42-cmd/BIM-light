// Rozklad typu okna / dveří na díly v rovině pohledu ze strany otvírání (mm, x zleva, z od spodku otvoru):
// otvor, rám, pole, křídla, sklo, sloupky. Na rozdíl od výkresu ukazuje náhled i připojovací spáru (maketa).
// Dveře nemají dole rám ani spáru – práh je zvlášť (jako v jádře, window/outline.ts).
import {
  clipConvex,
  hasSash,
  insetConvex,
  isBottomEdge,
  layoutGrid,
  mirrorGrid,
  mirrorShape,
  nodeAt,
  rectPolygon,
  shapeOutline,
  slides,
  turnsSideways,
  DEFAULT_INSULATION_OVERLAP,
  type GridPanel,
  type GridRect,
  type Vec2,
  type WindowType,
} from '@bim-light/core';
import type { P2 } from '../field-picture/solids.ts';
import { points } from './base.ts';

export interface PicPanel {
  readonly path: readonly number[];
  readonly rect: GridRect;
  readonly panel: GridPanel;
  readonly outline: readonly P2[];
  /** Má pole vlastní křídlo s rámem? */
  readonly sash: boolean;
  readonly glass: readonly P2[];
  /** Meze skla (značka otevírání). */
  readonly box: GridRect;
}

export interface PicBar {
  readonly dir: 'cols' | 'rows';
  readonly rect: GridRect;
  readonly outline: readonly P2[];
}

export interface PicSplit {
  readonly dir: 'cols' | 'rows';
  readonly rect: GridRect;
  readonly bounds: readonly number[];
  readonly sizes: readonly (number | null)[];
}

export interface PicParts {
  readonly hole: readonly P2[];
  readonly outer: readonly P2[];
  readonly inner: readonly P2[];
  readonly panels: readonly PicPanel[];
  readonly bars: readonly PicBar[];
  /** Osy štulpů (dělení bez sloupku). */
  readonly stulps: readonly { readonly a: P2; readonly b: P2 }[];
  readonly splits: readonly PicSplit[];
}

export const boundsOf = (pts: readonly P2[]): GridRect => ({
  x0: Math.min(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])),
  x1: Math.max(...pts.map((p) => p[0])),
  z1: Math.max(...pts.map((p) => p[1])),
});

const narrowed = (t: WindowType, v: readonly Vec2[], d: number): Vec2[] =>
  insetConvex(v, (i) => (t.kind === 'door' && isBottomEdge(v, i) ? 0 : d));

function panelParts(
  t: WindowType,
  inner: readonly Vec2[],
  p: Pick<PicPanel, 'path' | 'rect' | 'panel'>,
): PicPanel {
  const outline = clipConvex(rectPolygon(p.rect), inner);
  const sash = hasSash(p.panel.op) && t.frame.sash > 0 && p.panel.fill !== 'solid';
  const glass = points(sash ? insetConvex(outline, () => t.frame.sash) : outline);
  return {
    path: p.path,
    rect: p.rect,
    panel: p.panel,
    outline: points(outline),
    sash,
    glass,
    box: boundsOf(glass),
  };
}

function decompose(t: WindowType): PicParts {
  const hole = shapeOutline(t.shape, { x0: 0, z0: 0, x1: t.width, z1: t.height });
  const outer = narrowed(t, hole, t.joint);
  const inner = narrowed(t, outer, t.frame.width);
  const lay = layoutGrid(t.grid, boundsOf(points(inner)), t.frame.width);
  const splits = lay.splits.map((s) => {
    const n = nodeAt(t.grid, s.path);
    return { ...s, bar: n.kind === 'split' ? n.bar : null, sizes: n.kind === 'split' ? n.sizes : [] };
  });
  const axis = (s: (typeof splits)[number], m: number): { a: P2; b: P2 } =>
    s.dir === 'cols'
      ? { a: [s.rect.x0 + m, s.rect.z0], b: [s.rect.x0 + m, s.rect.z1] }
      : { a: [s.rect.x0, s.rect.z1 - m], b: [s.rect.x1, s.rect.z1 - m] };
  return {
    hole: points(hole),
    outer: points(outer),
    inner: points(inner),
    panels: lay.panels.map((p) => panelParts(t, inner, p)).filter((p) => p.outline.length > 2),
    bars: lay.bars
      .map((b) => ({ dir: b.dir, rect: b.rect, outline: points(clipConvex(rectPolygon(b.rect), inner)) }))
      .filter((b) => b.outline.length > 2),
    stulps: splits.filter((s) => s.bar === 0).flatMap((s) => s.bounds.slice(1, -1).map((m) => axis(s, m))),
    splits,
  };
}

const memo = new WeakMap<WindowType, PicParts>();
/** Díly typu; pro tentýž typ se počítají jednou (náhled, miniatura i dlaždice). */
export function picParts(t: WindowType): PicParts {
  const known = memo.get(t);
  if (known) return known;
  const p = decompose(t);
  memo.set(t, p);
  return p;
}

/** Typ, jak ho vidí pozorovatel zvenku (levé ↔ pravé). */
export function seenOutside(t: WindowType): WindowType {
  const swap = (r: WindowType['reveals']['exterior']) => ({ ...r, left: r.right, right: r.left });
  return {
    ...t,
    grid: mirrorGrid(t.grid),
    shape: mirrorShape(t.shape),
    reveals: { exterior: swap(t.reveals.exterior), interior: swap(t.reveals.interior) },
  };
}

/** Přesah zateplení přes rám; bezrámové okno rám zakryje celý samo. */
export const overlapOf = (t: WindowType): number =>
  isFrameless(t) ? 0 : (t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP);
export const isFrameless = (t: WindowType): boolean => !!t.frameless && t.kind === 'window';
export const sillSide = (t: WindowType, side: 'inner' | 'outer'): number => t.sills[side].side ?? 20;
export const lintelHeight = (t: WindowType): number => (t.lintel?.on ? t.lintel.height : 0);
export const isSolid = (p: { readonly panel: GridPanel }): boolean => p.panel.fill === 'solid';
/** Má pole kliku nebo závěsy na straně (otvíravé, posuvné)? */
export const moves = (p: { readonly panel: GridPanel }): boolean =>
  turnsSideways(p.panel.op) || slides(p.panel.op);

/** Poloha kliky pole a směr k závěsům (jako jádro, window/view-marks.ts handleAt). */
export function handleOf(t: WindowType, q: PicPanel): { x: number; z: number; to: 1 | -1 } {
  const r = q.rect;
  const left = q.panel.hinge === 'left';
  const ins = t.frame.sash > 0 && !isSolid(q) ? t.frame.sash / 2 : 70;
  const h = t.hardware.handleHeight;
  const z = Math.min(r.z1 - 80, Math.max(r.z0 + 80, h > 0 ? h : (r.z0 + r.z1) / 2));
  return { x: left ? r.x1 - ins : r.x0 + ins, z, to: left ? -1 : 1 };
}
