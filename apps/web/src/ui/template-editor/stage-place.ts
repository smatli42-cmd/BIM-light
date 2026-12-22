// Umístění pohledu na šablonu ve velkém i malém okně (schválená maketa): obálka kusu vepsaná do okna s okraji na
// kóty, půdorys s čelem dole, pohledy s podlahou dole. Rozměry v bodech obrázku (12 bodů = 1 rem).
import {
  sizeMeasure,
  type CustomTemplate,
  type TemplateEvaluation,
  type TemplateView,
  type TemplateViewShape,
  type Vec2,
} from '@bim-light/core';
import type { StageZoom } from '../assembly-editor/stage-zoom.ts';

export interface StageMap {
  readonly k: number;
  readonly x: (u: number) => number;
  readonly y: (v: number) => number;
  /** Bod okna → mm kusu. */
  readonly mm: (px: number, py: number) => Vec2;
}

export interface StageBounds {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Okraje (vlevo, vpravo, nahoře, dole): velký pohled s kótami, malý bez nich. */
const PAD = { main: [128, 128, 34, 92], small: [14, 14, 8, 12] } as const;

const AXES = { plan: ['x', 'y'], front: ['x', 'z'], side: ['y', 'z'] } as const;
const SIZE = { x: 'w', y: 'd', z: 'h' } as const;

/** Obálka pohledu: míry kusu a všechno, co přes ně přečnívá. */
export function viewBounds(
  t: CustomTemplate,
  e: TemplateEvaluation,
  view: TemplateView,
  shapes: readonly TemplateViewShape[],
): StageBounds {
  const [w, h] = AXES[view].map((axis) => {
    const key = sizeMeasure(t, axis);
    const v = key === undefined ? undefined : e.values[key];
    return typeof v === 'number' ? v : e.envelope[SIZE[axis]];
  }) as [number, number];
  const pts = shapes.flatMap((s) => s.polygons.flatMap((p) => p.outer));
  return {
    x0: Math.min(0, ...pts.map((p) => p.x)),
    x1: Math.max(w, 1, ...pts.map((p) => p.x)),
    y0: Math.min(0, ...pts.map((p) => p.y)),
    y1: Math.max(h, 1, ...pts.map((p) => p.y)),
  };
}

export function stageMap(
  b: StageBounds,
  view: TemplateView,
  w: number,
  h: number,
  main: boolean,
  zoom: StageZoom,
): StageMap {
  const [l0, r0, t, d] = PAD[main ? 'main' : 'small'];
  // V úzkém okně boční okraje ustoupí kresbě.
  const f = main ? Math.min(1, Math.max(0.5, w / 420)) : 1;
  const [l, r] = [l0 * f, r0 * f];
  const [bw, bh] = [b.x1 - b.x0, b.y1 - b.y0];
  const k = Math.max(0.001, Math.min((w - l - r) / bw, (h - t - d) / bh));
  const ox = l + (w - l - r - bw * k) / 2 - b.x0 * k;
  const top = t + (h - t - d - bh * k) / 2;
  const down = view === 'plan';
  const oy = down ? top - b.y0 * k : top + b.y1 * k;
  const dir = down ? 1 : -1;
  const { z, dx, dy } = zoom;
  return {
    k: k * z,
    x: (u) => (ox + u * k) * z + dx,
    y: (v) => (oy + dir * v * k) * z + dy,
    mm: (px, py) => ({ x: ((px - dx) / z - ox) / k, y: (dir * ((py - dy) / z - oy)) / k }),
  };
}
