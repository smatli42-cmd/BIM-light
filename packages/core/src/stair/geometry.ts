// Spočítané schodiště (základ 4): výška z vazby na podlaží, kostra ze stopy a pravidel dělení (skeleton.ts)
// a z ní rozvržení pro kresbu, řez, 3D, IFC a zábradlí (skeleton-layout.ts). Jedna funkce pro dotazy,
// kontroly i kresbu.
import { stairFloors, type StairFloors } from './floors.ts';
import type { Vec2 } from '../geometry/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import type { StairSteps } from './calc.ts';
import type { StairLayout } from './layout.ts';
import { centerPath, pathError } from './path.ts';
import { skeletonLayout } from './skeleton-layout.ts';
import { stairSkeleton, type StairSkeleton } from './skeleton.ts';
import type { Stair, StairRules, StairType } from './types.ts';

export interface StairGeometry {
  readonly type: StairType;
  readonly rules: StairRules | null;
  /** Spodek (nástup) a vršek (výstup) nad ±0 (mm). */
  readonly bottom: number;
  readonly top: number;
  /** Souhrn: H, počet výšek n, h = H / n, b prvního ramene se stupnicemi, sklon. */
  readonly steps: StairSteps;
  readonly center: readonly Vec2[];
  readonly layout: StairLayout;
  readonly skeleton: StairSkeleton;
  /** Skladba podlahy u nástupu a výstupu z desek modelu (díly skladby s `auto`). */
  readonly floors: StairFloors;
}

const perModel = new WeakMap<Model, WeakMap<Stair, StairGeometry | string>>();

/**
 * stairGeometry s mezipamětí pro jeden stav modelu (model i schodiště jsou neměnné): kresba kót, výškových kót
 * a popisů v řezu se ptá na totéž schodiště mnohokrát za jedno překreslení (kontrola K5a).
 */
export function stairGeometryOf(model: Model, s: Stair): StairGeometry | string {
  let m = perModel.get(model);
  if (!m) perModel.set(model, (m = new WeakMap()));
  const hit = m.get(s);
  if (hit) return hit;
  const g = stairGeometry(model, s);
  m.set(s, g);
  return g;
}

/** Geometrie schodiště, nebo text chyby (neznámý typ, stopa nejde postavit, výška). */
export function stairGeometry(model: Model, s: Stair): StairGeometry | string {
  const type = model.stairTypes?.[s.typeId];
  if (!type) return `Typ schodiště ${s.typeId} neexistuje`;
  const fromLine = s.footprintFrom === 'line';
  const shape = fromLine ? pathError(s.points, s.corners) : null;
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
  const skeleton = stairSkeleton({
    zones: s.footprint,
    division: s.division,
    steps: s.steps,
    bottom: h.bottom,
    height: H,
    riserMax: type.riserMax,
    winderMethod: s.winderMethod ?? 'proportional',
    winderMin: rules?.winderMin ?? 130,
  });
  if (typeof skeleton === 'string') return skeleton;
  const { layout, center } = skeletonLayout(
    skeleton,
    fromLine ? centerPath(s.points, s.lineAt, s.width) : null,
  );
  const tread = skeleton.flights.find((f) => f.treads > 0)?.going ?? 0;
  const steps: StairSteps = {
    height: H,
    risers: skeleton.risers,
    riser: skeleton.rise,
    tread,
    slope: (Math.atan2(skeleton.rise, tread) * 180) / Math.PI,
  };
  const floors = stairFloors(model, layout, h.bottom, h.top);
  return { type, rules, bottom: h.bottom, top: h.top, steps, center, layout, skeleton, floors };
}

export const allStairs = (model: Model): Stair[] => Object.values(model.stairs ?? {});
