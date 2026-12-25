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
  type GridNode,
  type GridPanel,
  type GridRect,
  type Vec2,
  type WindowType,
} from '@bim-light/core';
import type { P2 } from '../field-picture/solids.ts';
import { points } from './base.ts';

export interface PicPanel {
  readonly path: readonly number[];
  /** Pole v obrázku (uvnitř rámu) a jeho díl mřížky v míře jádra – od té se počítají velikosti. */
  readonly rect: GridRect;
  readonly cell: GridRect;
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
  readonly path: readonly number[];
  /** Šířka sloupku (null = jako rám, 0 = štulp). */
  readonly bar: number | null;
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
  /** Celá mřížka v míře jádra. */
  readonly grid: GridRect;
}

export const boundsOf = (pts: readonly P2[]): GridRect => ({
  x0: Math.min(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])),
  x1: Math.max(...pts.map((p) => p[0])),
  z1: Math.max(...pts.map((p) => p[1])),
});

/** Obdélník oříznutý jiným. */
const within = (r: GridRect, b: GridRect): GridRect => ({
  x0: Math.max(r.x0, b.x0),
  z0: Math.max(r.z0, b.z0),
  x1: Math.min(r.x1, b.x1),
  z1: Math.min(r.z1, b.z1),
});

const narrowed = (t: WindowType, v: readonly Vec2[], d: number): Vec2[] =>
  insetConvex(v, (i) => (t.kind === 'door' && isBottomEdge(v, i) ? 0 : d));

function panelParts(
  t: WindowType,
  inner: readonly Vec2[],
  p: Pick<PicPanel, 'path' | 'rect' | 'panel'>,
): PicPanel {
  const rect = within(p.rect, boundsOf(points(inner)));
  const outline = clipConvex(rectPolygon(rect), inner);
  const sash = hasSash(p.panel.op) && t.frame.sash > 0 && p.panel.fill !== 'solid';
  const glass = points(sash ? insetConvex(outline, () => t.frame.sash) : outline);
  return {
    path: p.path,
    rect,
    cell: p.rect,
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
  // Mřížka se měří jako v jádře: rám přímo na ostění, bez připojovací spáry (window/outline.ts). Spára je vidět jen
  // v obrázku, jinak by kóta dílu nesouhlasila s půdorysem.
  const grid = boundsOf(points(narrowed(t, hole, t.frame.width)));
  const seen = boundsOf(points(inner));
  const lay = layoutGrid(t.grid, grid, t.frame.width);
  const splits = lay.splits.map((s) => {
    const n = nodeAt(t.grid, s.path);
    return { ...s, bar: n.kind === 'split' ? n.bar : null, sizes: n.kind === 'split' ? n.sizes : [] };
  });
  const axis = (s: (typeof splits)[number], m: number): { a: P2; b: P2 } => {
    const r = within(s.rect, seen);
    return s.dir === 'cols'
      ? { a: [s.rect.x0 + m, r.z0], b: [s.rect.x0 + m, r.z1] }
      : { a: [r.x0, s.rect.z1 - m], b: [r.x1, s.rect.z1 - m] };
  };
  return {
    grid,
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

/** Cesta k poli z obrázku zvenku na cestu v typu (a zpět): sloupce jdou v zrcadle v opačném pořadí. */
export function mirrorPath(t: WindowType, path: readonly number[]): number[] {
  let n: GridNode | undefined = t.grid;
  return path.map((i) => {
    if (n?.kind !== 'split') return i;
    const at = n.dir === 'cols' ? n.children.length - 1 - i : i;
    n = n.children[i];
    return at;
  });
}

/**
 * Hranice dílů dělení, jak je ukazují kóty a pole (mm od levého okraje / spodku otvoru, řady shora): krajní díl
 * se měří od okraje otvoru, vnitřní od osy k ose.
 */
export function shownEdges(t: WindowType, s: Pick<PicSplit, 'dir' | 'rect' | 'bounds'>): number[] {
  const n = s.bounds.length - 1;
  const at = s.bounds.map((b) => (s.dir === 'cols' ? s.rect.x0 + b : s.rect.z1 - b));
  return at.map((v, i) => (i === 0 || i === n ? shownEdge(t, s.dir, v) : v));
}

/** Hrana pole u rámu se kótuje od okraje otvoru, u sloupku nebo příčky od jejich osy. */
export function shownEdge(t: WindowType, dir: 'cols' | 'rows', v: number): number {
  const b = picParts(t).grid;
  const [lo, hi, size] = dir === 'cols' ? [b.x0, b.x1, t.width] : [b.z0, b.z1, t.height];
  if (Math.abs(v - lo) < 0.5) return 0;
  if (Math.abs(v - hi) < 0.5) return size;
  return barAxis(t, dir, v);
}

/** Osa sloupku (příčky), jejíž líc leží na `v`; jinak `v`. */
function barAxis(t: WindowType, dir: 'cols' | 'rows', v: number): number {
  for (const { dir: d, rect: r } of picParts(t).bars) {
    const [a, b] = d === 'cols' ? [r.x0, r.x1] : [r.z0, r.z1];
    if (d === dir && (Math.abs(v - a) < 0.5 || Math.abs(v - b) < 0.5)) return (a + b) / 2;
  }
  return v;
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
export const overlapOf = (t: WindowType, top = false): number => {
  if (isFrameless(t)) return 0;
  const side = t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP;
  return top && hasTop(t) ? (t.insulationOverlapTop ?? side) : side;
};
/** Zateplení v ostění u hlouběji osazeného rámu; 0 = stejné jako přes rám. */
export const revealThickness = (t: WindowType, top = false): number => {
  const side = t.insulationReveal ?? 0;
  return top && hasTop(t) ? (t.insulationRevealTop ?? side) : side;
};
/** Má okno horní hranu s vlastní mírou? Kulaté má jednu míru po celém obvodu. */
export const hasTop = (t: WindowType): boolean => t.shape.kind !== 'round';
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
