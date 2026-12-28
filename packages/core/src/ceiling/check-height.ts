// Meze výšky podhledu pro příkazy (nastavení výšky i svislý posun): hláška říká, kam až jde.
import { fail } from '../commands/types.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { highestOver } from './above.ts';
import { ceilingBase, solvedCeiling } from './solve.ts';
import { heightLimits } from './summary.ts';
import type { Ceiling, CeilingHeight } from './types.ts';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Nejvyšší místo konstrukce nad podhledem (mm nad ±0,000): střecha, vikýř nebo deska, bez nich strop místnosti. */
export const ceilingLimit = (
  m: Model,
  of: Pick<Ceiling, 'storeyId' | 'status' | 'variant'>,
  polys: readonly PlanePolygon[],
  base: { readonly floor: number; readonly structure: number },
): number => Math.max(base.structure, highestOver(m, of, polys, base.floor) ?? base.structure);

/** Výška podhledu nebo jeho úrovně musí ležet v mezích místnosti; hláška říká, kam až jde. */
export function checkHeight(m: Model, c: Ceiling, height: CeilingHeight = c.height): void {
  const s = solvedCeiling(m, c.id);
  if (!s) return;
  const { structure, floor } = ceilingBase(m, c, s.room, s.plan);
  const range = heightLimits(structure - floor, ceilingLimit(m, c, s.plan, { floor, structure }) - floor);
  const { min, max } = height.from === 'floor' ? range.clear : range.drop;
  if (height.value < min || height.value > max) fail('invalid', `Hodnota jde od ${mm(min)} do ${mm(max)} mm`);
}
