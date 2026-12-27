// Obdélník 2D kresby čísly u kurzoru (docs/standard-rucni-kresleni.md 2.4): Šířka a Hloubka u obdélníku dvěma rohy,
// u natočeného po první hraně jeho šířka. Stejný výpočet a stejná pole má kreslení desky.
import { rectTrackerPoint, rotatedWidthPoint, type Vec2 } from '@bim-light/core';
import type { DraftDefaults } from '../../../session/draft-defaults.ts';
import type { TypedInput } from '../../../session/ui-state.ts';
import type { TrackerField } from '../../types.ts';
import { rectFields } from '../slab-tool-parts.ts';
import type { DraftToolKind } from './draft-kinds.ts';

/** Obdélník, jeho natočená varianta, nebo jiný tvar. */
export function boxMethod(kind: DraftToolKind, d: DraftDefaults): 'rect' | 'rotated' | null {
  if (kind === 'rect') return d.rect === 'rotated' ? 'rotated' : 'rect';
  if (kind === 'hatch' && d.hatch !== 'polygon') return d.hatch;
  return null;
}

/** Krok, ve kterém se píše rozměr: roh proti prvnímu, nebo šířka nad první hranou natočeného. */
export function boxStep(kind: DraftToolKind, d: DraftDefaults, points: number): 'rect' | 'rotated' | null {
  const m = boxMethod(kind, d);
  return m && points === (m === 'rect' ? 1 : 2) ? m : null;
}

export function boxPoint(step: 'rect' | 'rotated', pts: readonly Vec2[], mouse: Vec2, t: TypedInput) {
  const [a, b] = pts as readonly [Vec2, Vec2];
  return step === 'rect'
    ? rectTrackerPoint(a, mouse, { width: t.len, depth: t.ang })
    : rotatedWidthPoint(a, b, mouse, t.len);
}

export function boxFields(
  step: 'rect' | 'rotated',
  pts: readonly Vec2[],
  cur: Vec2,
  t: TypedInput,
): TrackerField[] {
  const [a, b] = pts as readonly [Vec2, Vec2];
  return rectFields(step, pts, cur, t, step === 'rect' ? 0 : rotatedWidthPoint(a, b, cur, '').width);
}
