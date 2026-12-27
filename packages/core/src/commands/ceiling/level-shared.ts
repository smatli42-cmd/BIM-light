// Společné pro příkazy úrovní podhledu: vyhledání, skladba s výjimkami, kontrola tvaru a zápis.
import { boxOf, type LevelBox } from '../../ceiling/level-box.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import {
  BAND_WIDTH,
  BASE_LEVEL,
  MIN_LEVEL_SIZE,
  type Ceiling,
  type CeilingLevel,
  type CeilingLevelShape,
} from '../../ceiling/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { validOutline } from '../slab/shared.ts';
import { fail } from '../types.ts';
import { ceilingOf } from './shared.ts';

export const LEVEL_REF = {
  ceilingId: S.id,
  levelId: { type: 'string' as const, description: 'id úrovně z ceiling.get (levels)' },
};

export const levelsOf = (c: Ceiling): readonly CeilingLevel[] => c.levels ?? [];

export const levelOf = (c: Ceiling, levelId: Id): CeilingLevel => {
  if (levelId === BASE_LEVEL) fail('invalid', 'Základní úroveň je celý podhled, má jen výšku a skladbu');
  return levelsOf(c).find((l) => l.id === levelId) ?? fail('not-found', `Úroveň ${levelId} v podhledu není`);
};

/** Podhled s jinými úrovněmi; bez úrovní pole v datech není. */
export function withLevels(c: Ceiling, levels: readonly CeilingLevel[]): Ceiling {
  const { levels: _old, ...rest } = c;
  return levels.length ? { ...rest, levels } : rest;
}

export const withLevel = (c: Ceiling, next: CeilingLevel): Ceiling =>
  withLevels(
    c,
    levelsOf(c).map((l) => (l.id === next.id ? next : l)),
  );

/** Skladba úrovně; stejná jako podhled se neukládá, aby šla dál s ním. */
export function levelTyped(c: Ceiling, l: CeilingLevel, typeId: Id): CeilingLevel {
  const { typeId: _old, ...rest } = l;
  return typeId === c.typeId ? rest : { ...rest, typeId };
}

/** Skladba jen základní úrovně: ostatní si nechají svou. */
export function baseTyped(c: Ceiling, typeId: Id): Ceiling {
  const next = { ...c, typeId };
  return withLevels(
    next,
    levelsOf(c).map((l) => levelTyped(next, l, l.typeId ?? c.typeId)),
  );
}

export const solvedOf = (m: Model, ceilingId: Id): CeilingSolved => {
  ceilingOf(m, ceilingId);
  return solvedCeiling(m, ceilingId) ?? fail('invalid', 'Podhled nemá typ, úrovně se nedají spočítat');
};

const span = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
export function inRange(v: number, min: number, max: number): number {
  if (v < min - 0.01 || v > max + 0.01) fail('invalid', `Hodnota jde od ${span(min)} do ${span(max)} mm`);
  return v;
}

export const bandShape = (width: number): CeilingLevelShape => ({
  kind: 'band',
  width: inRange(width, BAND_WIDTH.min, BAND_WIDTH.max),
});

/** Vlastní tvar: platný obrys, aspoň 200 mm na šířku i hloubku. */
export function ownShape(pts: readonly Vec2[]): CeilingLevelShape {
  const points = validOutline(pts);
  const b = boxOf(points);
  if (Math.min(b.x1 - b.x0, b.y1 - b.y0) < MIN_LEVEL_SIZE - 0.01)
    fail('invalid', `Úroveň musí mít aspoň ${MIN_LEVEL_SIZE} mm na šířku i na hloubku`);
  return { kind: 'own', points };
}

export const boxOfLevel = (l: CeilingLevel): { points: readonly Vec2[]; box: LevelBox } =>
  l.shape.kind === 'own'
    ? { points: l.shape.points, box: boxOf(l.shape.points) }
    : fail('invalid', 'Pás po obvodu má jen šířku, posunout ani natáhnout nejde');
