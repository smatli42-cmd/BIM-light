// Spočítané schodiště (základ 4): výška z vazby na podlaží, stupně z typu, osa ramen a rozvržení.
// Jedna funkce pro dotazy, kontroly, 3D a (v S2) kresbu.
import type { Vec2 } from '../geometry/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { stairSteps, type StairSteps } from './calc.ts';
import { stairLayoutOrError, type StairLayout } from './layout.ts';
import { centerPath, pathError } from './path.ts';
import type { Stair, StairRules, StairType } from './types.ts';

export interface StairGeometry {
  readonly type: StairType;
  readonly rules: StairRules | null;
  /** Spodek (nástup) a vršek (výstup) nad ±0 (mm). */
  readonly bottom: number;
  readonly top: number;
  readonly steps: StairSteps;
  readonly center: readonly Vec2[];
  readonly layout: StairLayout;
}

/** Geometrie schodiště, nebo text chyby (neznámý typ, špatná čára, výška). */
export function stairGeometry(model: Model, s: Stair): StairGeometry | string {
  const type = model.stairTypes?.[s.typeId];
  if (!type) return `Typ schodiště ${s.typeId} neexistuje`;
  const shape = pathError(s.points, s.corners);
  if (shape) return shape;
  let h;
  try {
    h = resolveHeight(model, s.height);
  } catch (e) {
    return (e as Error).message;
  }
  const H = h.top - h.bottom;
  if (!(H > 0)) return 'Vršek schodiště musí být nad nástupem';
  const rules = model.stairRules?.[type.rulesId] ?? null;
  const steps = stairSteps(H, type.riserMax, type.treadMin, rules?.stepTarget ?? 630);
  const center = centerPath(s.points, s.lineAt, s.width);
  const layout = stairLayoutOrError(center, steps, s.width, s.landingDepth, h.bottom, {
    corners: s.corners,
    method: s.winderMethod ?? 'proportional',
    winderMin: rules?.winderMin ?? 130,
  });
  if (typeof layout === 'string') return layout;
  return { type, rules, bottom: h.bottom, top: h.top, steps, center, layout };
}

export const allStairs = (model: Model): Stair[] => Object.values(model.stairs ?? {});
