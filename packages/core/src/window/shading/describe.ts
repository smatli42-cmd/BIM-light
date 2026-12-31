// Stínění slovy a čísly: dotaz window.list, Vlastnosti a výpis (návrh venkovních žaluzií, Na co program upozorní).
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import { getWall } from '../../wall/queries.ts';
import type { ShadingBox, ShadingProblem } from './box.ts';
import { shadingSetting } from './setting.ts';
import type { ShadingKind, ShadingMount } from './types.ts';

export const SHADING_KIND_NAMES: Readonly<Record<ShadingKind, string>> = {
  'Z-90': 'žaluzie Z-90',
  'C-80': 'žaluzie C-80',
  'Z-70': 'žaluzie Z-70',
  roller: 'roleta',
  screen: 'screen',
};

export const SHADING_MOUNT_NAMES: Readonly<Record<ShadingMount, string>> = {
  cladding: 'za obkladem',
  plaster: 'pod omítkou',
  exposed: 'přiznaný',
};

const up = (n: number) => Math.ceil(n - 1e-6);

const TEXTS: Readonly<Record<ShadingProblem['kind'], (by: number, b: ShadingBox) => string>> = {
  room: (by) => `Kastlík se před nosnou stěnu nevejde, chybí ${up(by)} mm`,
  rear: (_by, b) => `Za kastlíkem zbývá jen ${Math.round(b.rear)} mm izolace`,
  stack: (by) => `Kastlík je nízký, svazek vyčnívá o ${up(by)} mm`,
  frame: (by) => `Rám okna zasahuje do prostoru žaluzie o ${up(by)} mm`,
  size: () => 'Okno je vyšší, než se stínění vyrábí',
};

export const shadingProblemTexts = (b: ShadingBox): string[] => b.problems.map((p) => TEXTS[p.kind](p.by, b));

/** Kastlík okna ve stěně, nebo null (bez stínění). */
export function shadingOf(model: Model, o: Opening): ShadingBox | null {
  if (!shadingSetting(model, o)) return null;
  return openingReveal(model, o, getWall(model, o.hostId))?.shading ?? null;
}

/** Souhrn pro dotaz a výpis: zaokrouhleno na mm. */
export function shadingSummary(model: Model, o: Opening) {
  const b = shadingOf(model, o);
  if (!b) return null;
  const v = b.values;
  return {
    kind: v.kind,
    mount: b.mount,
    width: Math.round(b.blind[1] - b.blind[0]),
    clearHeight: Math.round(b.clear),
    stack: b.stack,
    boxHeight: b.height,
    boxLength: Math.round(b.length[1] - b.length[0]),
    insulationBehind: b.mount === 'exposed' ? null : Math.round(b.rear),
    rails: v.rails,
    drawn: v.drawn,
    color: v.colorRef,
    control: v.control,
    own: o.fill?.shading !== undefined,
    warnings: shadingProblemTexts(b),
  };
}
