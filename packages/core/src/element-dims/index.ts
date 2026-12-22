// Dočasné kóty trámu, sloupku a schodiště v půdorysu – jedna cesta pro obrazovku, příkaz i dotaz AI (základy 6, 15, 20).
import { findBeam } from '../beam/queries.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { PieceGap } from '../temp-dims/types.ts';
import { beamGaps } from './beam.ts';
import { beamMoveEffects } from './effects.ts';
import { stairGaps } from './stair.ts';

export type DimElementKind = 'beam' | 'stair';

/** Druh prvku, který má tyto kóty; null = jiný prvek. */
export function dimElementKind(m: Model, id: Id): DimElementKind | null {
  if (findBeam(m, id)) return 'beam';
  return m.stairs?.[id] ? 'stair' : null;
}

export const dimElementStorey = (m: Model, id: Id): Id | null =>
  (findBeam(m, id) ?? m.stairs?.[id])?.storeyId ?? null;

/** Odstupy prvku na strany; `around` = model okolí (při tažení se hýbe jen prvek, sousedé stojí). */
export function elementGaps(m: Model, id: Id, around: Model = m): PieceGap[] {
  const b = findBeam(m, id);
  if (b) return beamGaps(m, b, around);
  const s = m.stairs?.[id];
  return s ? stairGaps(m, s, around) : [];
}

/** Co se posunem prvku změní kromě polohy (věty pro hlášku a pro AI). */
export function elementMoveEffects(m: Model, id: Id): string[] {
  const b = findBeam(m, id);
  return b ? beamMoveEffects(m, b) : [];
}

/** Osový odstup trámu 0 by dal osy na sebe; schodiště jde s 0 přirazit ke stěně. */
export const gapAllowsZero = (kind: DimElementKind) => kind === 'stair';
