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
 * Geometrie schodiště, nebo text chyby (neznámý typ, stopa nejde postavit, výška). Pro jeden stav modelu se počítá
 * jednou (model i schodiště jsou neměnné): kresba, výběr, pohyb myši i kóty se ptají na totéž schodiště mnohokrát
 * za překreslení (kontrola K5a, fronta R1204-11).
 */
export function stairGeometry(model: Model, s: Stair): StairGeometry | string {
  let m = perModel.get(model);
  if (!m) perModel.set(model, (m = new WeakMap()));
  const hit = m.get(s);
  if (hit !== undefined) return hit;
  const g = compute(model, s);
  m.set(s, g);
  return g;
}

/** Dřívější jméno téže funkce. */
export const stairGeometryOf = stairGeometry;

type Shape = Pick<StairGeometry, 'steps' | 'center' | 'layout' | 'skeleton'>;
interface ShapeInput {
  readonly type: StairType;
  readonly rules: StairRules | null;
  readonly bottom: number;
  readonly height: number;
}
/** Poslední tvar schodiště: změna jiného prvku modelu kostru (zabíhavé stupně) znovu nepočítá. */
const shapes = new WeakMap<Stair, { readonly input: ShapeInput; readonly shape: Shape | string }>();

function shapeOf(s: Stair, x: ShapeInput): Shape | string {
  const old = shapes.get(s);
  const keep =
    old &&
    old.input.type === x.type &&
    old.input.rules === x.rules &&
    old.input.bottom === x.bottom &&
    old.input.height === x.height;
  if (keep) return old.shape;
  const shape = computeShape(s, x);
  shapes.set(s, { input: x, shape });
  return shape;
}

/** Kostra ze stopy a pravidel dělení, rozvržení a souhrn stupňů. */
function computeShape(s: Stair, { type, rules, bottom, height }: ShapeInput): Shape | string {
  const skeleton = stairSkeleton({
    zones: s.footprint,
    division: s.division,
    steps: s.steps,
    bottom,
    height,
    riserMax: type.riserMax,
    winderMethod: s.winderMethod ?? 'proportional',
    winderMin: rules?.winderMin ?? 130,
  });
  if (typeof skeleton === 'string') return skeleton;
  const { layout, center } = skeletonLayout(
    skeleton,
    s.footprintFrom === 'line' ? centerPath(s.points, s.lineAt, s.width) : null,
  );
  const tread = skeleton.flights.find((f) => f.treads > 0)?.going ?? 0;
  const steps: StairSteps = {
    height,
    risers: skeleton.risers,
    riser: skeleton.rise,
    tread,
    slope: (Math.atan2(skeleton.rise, tread) * 180) / Math.PI,
  };
  return { steps, center, layout, skeleton };
}

function compute(model: Model, s: Stair): StairGeometry | string {
  const type = model.stairTypes?.[s.typeId];
  if (!type) return `Typ schodiště ${s.typeId} neexistuje`;
  const bad = s.footprintFrom === 'line' ? pathError(s.points, s.corners) : null;
  if (bad) return bad;
  let h;
  try {
    h = resolveHeight(model, s.height);
  } catch (e) {
    return (e as Error).message;
  }
  const height = h.top - h.bottom;
  if (!(height > 0)) return 'Vršek schodiště musí být nad nástupem';
  const rules = model.stairRules?.[type.rulesId] ?? null;
  const shape = shapeOf(s, { type, rules, bottom: h.bottom, height });
  if (typeof shape === 'string') return shape;
  const floors = stairFloors(model, shape.layout, h.bottom, h.top);
  return { type, rules, bottom: h.bottom, top: h.top, ...shape, floors };
}

export const allStairs = (model: Model): Stair[] => Object.values(model.stairs ?? {});
