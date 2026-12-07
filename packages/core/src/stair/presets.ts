// Předvolby tvaru (katalog-schodiste 7): tvar → zadaná čára (osa ramen). Neukládají se – výsledkem je
// běžné schodiště s čárou; nástroj (S2) i AI je sdílí. Dvouramenná: první rameno má o stupeň víc při lichém n
// (ČSN: sudé n = stejná ramena). Zrcadlo U musí být kratší než šířka stupně (jinak by se z něj stalo rameno).
// Zabíhavé L a U (S4a) jsou jedno rameno: přímé části se dorovnají tak, aby výstupní čára (s obloukem v lomu,
// walk.ts) měla přesně (n − 1) × b. Trojramenné má dvě podesty a stupně rozdělené do tří ramen.
import { add, leftNormal, mul, vec, type Vec2 } from '../geometry/index.ts';
import type { StairSteps } from './calc.ts';
import type { StairCorner } from './types.ts';
import { walklineFromOuter } from './walk.ts';

export type StairShape =
  | 'straight'
  | 'straight-landing'
  | 'L-landing'
  | 'L-winders'
  | 'U-landing'
  | 'U-winders'
  | 'three-run'
  | 'curved'
  | 'spiral';
export const STAIR_SHAPES: readonly StairShape[] = [
  'straight',
  'straight-landing',
  'L-landing',
  'L-winders',
  'U-landing',
  'U-winders',
  'three-run',
  'curved',
  'spiral',
];

/** Tvary po oblouku (K4): stopa = zóna po oblouku (`presets-arc.ts`), ne čára. */
export const ARC_SHAPES: readonly StairShape[] = ['curved', 'spiral'];

export const STAIR_SHAPE_NAMES: Readonly<Record<StairShape, string>> = {
  straight: 'rovné jednoramenné',
  'straight-landing': 'rovné s mezipodestou',
  'L-landing': 'do L s podestou',
  'L-winders': 'do L se zabíhavými stupni',
  'U-landing': 'dvouramenné lomené s podestou (U)',
  'U-winders': 'do U se zabíhavými stupni',
  'three-run': 'trojramenné se dvěma podestami',
  curved: 'točité (rameno po oblouku)',
  spiral: 'vřetenové (kolem vřetena)',
};

export interface PresetInput {
  readonly shape: StairShape;
  /** Střed první podstupnice (nástup). */
  readonly origin: Vec2;
  /** Směr výstupu prvního ramene (° od osy x, proti směru hodin). */
  readonly direction: number;
  /** Na kterou stranu se schodiště otáčí (L, U). */
  readonly turn: 'left' | 'right';
  readonly width: number;
  /** Mezera mezi rameny U (zrcadlo, mm). */
  readonly gap: number;
  /** Hloubka mezipodesty rovného schodiště (mm). */
  readonly landingDepth: number;
}

export interface PresetResult {
  readonly points: Vec2[];
  readonly corners: StairCorner[];
}

/** Počet nášlapů v ramenech dvouramenného schodiště (rameno = výšky − 1). */
export function splitTreads(risers: number): [number, number] {
  const r1 = Math.ceil(risers / 2);
  return [Math.max(0, r1 - 1), Math.max(0, risers - r1 - 1)];
}

const round = (p: Vec2): Vec2 => vec(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10);

/** Rozdělení výšek do tří ramen (rozdíl nejvýš 1, delší ramena dřív). */
export function splitThree(risers: number): [number, number, number] {
  const base = Math.floor(risers / 3);
  const extra = risers - 3 * base;
  return [0, 1, 2].map((i) => Math.max(0, base + (i < extra ? 1 : 0) - 1)) as [number, number, number];
}

/** Zabíhavé L / U: délky přímých částí výstupní čáry, aby celá měla (n − 1) × b. */
function winderLegs(p: PresetInput, steps: StairSteps, turns: number): [number, number] | string {
  const r = p.width / 2 + Math.max(0, p.width / 2 - walklineFromOuter(p.width));
  const straight = (steps.risers - 1) * steps.tread - turns * r * (Math.PI / 2) - (turns === 2 ? p.gap : 0);
  if (straight < 0) return 'Schodiště je na zabíhavé stupně krátké – zvolte podestu nebo menší šířku';
  const s1 = Math.round(straight / 2);
  return [s1, straight - s1];
}

/** Čára schodiště pro předvolbu, nebo text chyby. */
export function presetPoints(p: PresetInput, steps: StairSteps): PresetResult | string {
  const a = (p.direction * Math.PI) / 180;
  const d = vec(Math.cos(a), Math.sin(a));
  const side = p.turn === 'left' ? leftNormal(d) : mul(leftNormal(d), -1);
  const b = steps.tread;
  const o = p.origin;
  if (ARC_SHAPES.includes(p.shape)) return 'Tvar po oblouku se zadává středem a poloměrem (arcPresetZone)';
  if (p.shape === 'straight')
    return { points: [o, add(o, mul(d, (steps.risers - 1) * b))].map(round), corners: [] };
  const [t1, t2] = splitTreads(steps.risers);
  if (p.shape === 'straight-landing') {
    const v = add(o, mul(d, t1 * b + p.landingDepth / 2));
    return { points: [o, v, add(v, mul(d, p.landingDepth / 2 + t2 * b))].map(round), corners: ['landing'] };
  }
  if (p.shape === 'L-winders' || p.shape === 'U-winders') {
    const legs = winderLegs(p, steps, p.shape === 'L-winders' ? 1 : 2);
    if (typeof legs === 'string') return legs;
    const q1 = add(o, mul(d, legs[0] + p.width / 2));
    if (p.shape === 'L-winders')
      return { points: [o, q1, add(q1, mul(side, p.width / 2 + legs[1]))].map(round), corners: ['winders'] };
    const q2 = add(q1, mul(side, p.width + p.gap));
    const end = add(q2, mul(d, -(p.width / 2 + legs[1])));
    return { points: [o, q1, q2, end].map(round), corners: ['winders', 'winders'] };
  }
  if (p.shape === 'three-run') {
    const [a1, a2, a3] = splitThree(steps.risers);
    const q1 = add(o, mul(d, a1 * b + p.width / 2));
    const q2 = add(q1, mul(side, p.width + a2 * b));
    return {
      points: [o, q1, q2, add(q2, mul(d, -(p.width / 2 + a3 * b)))].map(round),
      corners: ['landing', 'landing'],
    };
  }
  const p1 = add(o, mul(d, t1 * b + p.width / 2));
  if (p.shape === 'L-landing')
    return { points: [o, p1, add(p1, mul(side, p.width / 2 + t2 * b))].map(round), corners: ['landing'] };
  if (p.gap >= b) return `Zrcadlo ${p.gap} mm musí být menší než šířka stupně ${b} mm`;
  const p2 = add(p1, mul(side, p.width + p.gap));
  const end = add(p2, mul(d, -(p.width / 2 + t2 * b)));
  return { points: [o, p1, p2, end].map(round), corners: ['landing', 'landing'] };
}
