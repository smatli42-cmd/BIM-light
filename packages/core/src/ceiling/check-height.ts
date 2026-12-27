// Meze výšky podhledu pro příkazy (nastavení výšky i svislý posun): hláška říká, kam až jde.
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { ceilingBase, solvedCeiling } from './solve.ts';
import { heightLimits } from './summary.ts';
import type { Ceiling, CeilingHeight } from './types.ts';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Výška podhledu nebo jeho úrovně musí ležet v mezích místnosti; hláška říká, kam až jde. */
export function checkHeight(m: Model, c: Ceiling, height: CeilingHeight = c.height): void {
  const s = solvedCeiling(m, c.id);
  if (!s) return;
  const { structure, floor } = ceilingBase(m, c, s.room, s.plan);
  const range = heightLimits(structure - floor);
  const { min, max } = height.from === 'floor' ? range.clear : range.drop;
  if (height.value < min || height.value > max) fail('invalid', `Hodnota jde od ${mm(min)} do ${mm(max)} mm`);
}
