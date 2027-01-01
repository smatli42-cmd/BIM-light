// Stínění slovy a čísly: dotaz window.list, Vlastnosti a výpis (návrh venkovních žaluzií, Na co program upozorní).
import { wallDrawProblem } from '../../draw-guard/drawable.ts';
import { decimalText } from '../../geometry/round.ts';
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import { getWall } from '../../wall/queries.ts';
import type { ShadingBox, ShadingProblem } from './box.ts';
import { shadingConflicts } from './conflicts.ts';
import { depthOffer, innerDepthOf, offerText, usualDepth } from './depth.ts';
import { LIMITS } from './library.ts';
import { shadingSetting } from './setting.ts';
import type { ShadingControl, ShadingKind, ShadingMount, ShadingRails } from './types.ts';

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

export const SHADING_RAIL_NAMES: Readonly<Record<ShadingRails, string>> = {
  surface: 'přiznané',
  recessed: 'zapuštěné',
  cable: 'lanko',
};

export const SHADING_CONTROL_NAMES: Readonly<Record<ShadingControl, string>> = {
  motor: 'motor',
  crank: 'klika',
};

const m2 = (n: number) => `${decimalText(n, 1)} m²`;
const up = (n: number) => Math.ceil(n - 1e-6);

const TEXTS: Readonly<Record<ShadingProblem['kind'], (by: number, b: ShadingBox) => string>> = {
  room: (by, b) => {
    const offer = depthOffer(b);
    return `Kastlík se před nosnou stěnu nevejde, chybí ${up(by)} mm${offer ? `; ${offerText(b, offer)}` : ''}`;
  },
  rear: (_by, b) => `Za kastlíkem zbývá jen ${Math.round(b.rear)} mm izolace`,
  depth: (_by, b) =>
    `Kastlík hluboký ${Math.round(innerDepthOf(b))} mm je pro ${b.values.kind} mělký, výrobci udávají ${usualDepth(b.values.kind)} mm`,
  stack: (by) => `Kastlík je nízký, svazek vyčnívá o ${up(by)} mm`,
  frame: (by) => `Rám okna zasahuje do prostoru žaluzie o ${up(by)} mm`,
  size: () => 'Okno je vyšší, než se stínění vyrábí',
  width: (by) =>
    `Šířka žaluzie ${Math.round(by)} mm je mimo výrobu (${LIMITS.minWidth}–${LIMITS.maxWidth} mm)`,
  area: (by) => `Žaluzie ${m2(by)} je větší, než se vyrábí`,
  crank: (by) => `Žaluzie ${m2(by)} je na kliku moc velká (nejvýš ${LIMITS.crankArea} m²), zvol motor`,
};

export const shadingProblemTexts = (b: ShadingBox): string[] => b.problems.map((p) => TEXTS[p.kind](p.by, b));

/** Kastlík okna ve stěně, nebo null (bez stínění, nebo stěnu nejde nakreslit). */
export function shadingOf(model: Model, o: Opening): ShadingBox | null {
  if (!shadingSetting(model, o)) return null;
  const wall = getWall(model, o.hostId);
  return wallDrawProblem(model, wall) === null ? (openingReveal(model, o, wall)?.shading ?? null) : null;
}

/** Všechna upozornění ke stínění okna: kastlík sám, meze výroby a do čeho naráží. */
export function shadingWarnings(model: Model, o: Opening): string[] {
  const b = shadingOf(model, o);
  return b ? [...shadingProblemTexts(b), ...shadingConflicts(model, o, b)] : [];
}

/** Souhrn pro dotaz a výpis: zaokrouhleno na mm. */
export function shadingSummary(model: Model, o: Opening) {
  const b = shadingOf(model, o);
  if (!b) return null;
  const v = b.values;
  return {
    kind: v.kind,
    mount: b.mount,
    width: Math.round(b.size.width),
    height: Math.round(b.size.height),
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
    warnings: shadingWarnings(model, o),
  };
}
