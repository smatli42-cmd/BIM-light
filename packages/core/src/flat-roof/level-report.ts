// Vyrovnávací vrstva v souhrnu spádu (plocha-strecha P4, akceptační list 3, 5, 6): tloušťky, objem, kolik
// v nejvyšším místě chybí, a proč vrstva nepůsobí (leží pod spádovou vrstvou).
import { area } from './convex.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import { layerFaces, slabLayerStack } from './slab.ts';
import type { DrainSurface, SurfaceFace } from './surface.ts';

type CappedVolume = (faces: readonly SurfaceFace[], cap: number) => number;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Proč vyrovnávací vrstva nepůsobí (null = působí, nebo ji skladba nemá). */
export function levelProblem(model: Model, slab: Slab): string | null {
  const { layers, variable, level } = slabLayerStack(model, slab);
  if (level >= 0 || !layers.some((l) => l.variable === 'level')) return null;
  return variable < 0
    ? 'skladba nemá spádovou vrstvu – vyrovnávací vrstva nic nevyrovnává'
    : 'vyrovnávací vrstva leží pod spádovou – nic nevyrovnává';
}

export function levelReport(
  model: Model,
  slab: Slab,
  s: DrainSurface | null,
  maxExtra: number,
  capped: CappedVolume,
) {
  const { layers, level } = slabLayerStack(model, slab);
  const t = layers[level]?.thickness;
  if (t === undefined) return { level: null, levelProblem: levelProblem(model, slab) };
  const plan = Math.abs(area(slab.outline));
  const used = s ? capped(layerFaces(model, slab, s), t) : 0;
  return {
    level: {
      /** Tloušťka v nejnižším místě (typ) a v nejvyšším místě (mm). */
      maxThickness: t,
      minThickness: r1(Math.max(0, t - maxExtra)),
      volume: Math.round(((plan * t - used) / 1e9) * 1000) / 1000,
      /** Kolik vrstvě v nejvyšším místě chybí (mm, 0 = stačí). */
      short: r1(Math.max(0, maxExtra - t)),
    },
    levelProblem: null,
  };
}
