// Předvolby tvaru (katalog-schodiste 7): tvar → zadaná čára (osa ramen). Neukládají se – výsledkem je
// běžné schodiště s čárou; nástroj (S2) i AI je sdílí. Dvouramenná: první rameno má o stupeň víc při lichém n
// (ČSN: sudé n = stejná ramena). Zrcadlo U musí být kratší než šířka stupně (jinak by se z něj stalo rameno).
import { add, leftNormal, mul, vec, type Vec2 } from '../geometry/index.ts';
import type { StairSteps } from './calc.ts';
import type { StairCorner } from './types.ts';

export type StairShape = 'straight' | 'straight-landing' | 'L-landing' | 'U-landing';
export const STAIR_SHAPES: readonly StairShape[] = ['straight', 'straight-landing', 'L-landing', 'U-landing'];

export const STAIR_SHAPE_NAMES: Readonly<Record<StairShape, string>> = {
  straight: 'rovné jednoramenné',
  'straight-landing': 'rovné s mezipodestou',
  'L-landing': 'do L s podestou',
  'U-landing': 'dvouramenné lomené s podestou (U)',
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

/** Čára schodiště pro předvolbu, nebo text chyby. */
export function presetPoints(p: PresetInput, steps: StairSteps): PresetResult | string {
  const a = (p.direction * Math.PI) / 180;
  const d = vec(Math.cos(a), Math.sin(a));
  const side = p.turn === 'left' ? leftNormal(d) : mul(leftNormal(d), -1);
  const b = steps.tread;
  const o = p.origin;
  if (p.shape === 'straight')
    return { points: [o, add(o, mul(d, (steps.risers - 1) * b))].map(round), corners: [] };
  const [t1, t2] = splitTreads(steps.risers);
  if (p.shape === 'straight-landing') {
    const v = add(o, mul(d, t1 * b + p.landingDepth / 2));
    return { points: [o, v, add(v, mul(d, p.landingDepth / 2 + t2 * b))].map(round), corners: ['landing'] };
  }
  const p1 = add(o, mul(d, t1 * b + p.width / 2));
  if (p.shape === 'L-landing')
    return { points: [o, p1, add(p1, mul(side, p.width / 2 + t2 * b))].map(round), corners: ['landing'] };
  if (p.gap >= b) return `Zrcadlo ${p.gap} mm musí být menší než šířka stupně ${b} mm`;
  const p2 = add(p1, mul(side, p.width + p.gap));
  const end = add(p2, mul(d, -(p.width / 2 + t2 * b)));
  return { points: [o, p1, p2, end].map(round), corners: ['landing', 'landing'] };
}
