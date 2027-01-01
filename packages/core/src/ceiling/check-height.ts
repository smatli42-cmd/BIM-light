// Meze výšky podhledu pro příkazy (nastavení výšky i svislý posun): hláška říká, kam až jde.
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { topOver } from './above.ts';
import { ceilingBase, solvedCeiling } from './solve.ts';
import { heightLimits } from './summary.ts';
import type { Ceiling, CeilingHeight } from './types.ts';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Meze výšky podhledu (mm) pro příkaz i pole v panelu; null = podhled nemá tvar. */
export function heightRange(m: Model, c: Ceiling, from: CeilingHeight['from'] = c.height.from) {
  const s = solvedCeiling(m, c.id);
  if (!s) return null;
  const base = ceilingBase(m, c, s.room, s.plan);
  const range = heightLimits(base.structure - base.floor, topOver(m, c, s.plan, base) - base.floor);
  return from === 'floor' ? range.clear : range.drop;
}

/** Výška podhledu nebo jeho úrovně musí ležet v mezích místnosti; hláška říká, kam až jde. */
export function checkHeight(m: Model, c: Ceiling, height: CeilingHeight = c.height): void {
  const range = heightRange(m, c, height.from);
  if (!range) return;
  const { min, max } = range;
  if (height.value < min || height.value > max) fail('invalid', `Hodnota jde od ${mm(min)} do ${mm(max)} mm`);
}
