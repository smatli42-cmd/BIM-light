// Společné pro příkazy úrovní podhledu: vyhledání, skladba s výjimkami, kontrola tvaru a zápis.
import { carryEdges, ringBox } from '../../ceiling/edge-carry.ts';
import { fitted, type LevelBox } from '../../ceiling/level-box.ts';
import { hasArcs, ringOf } from '../../ceiling/ring.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import {
  BAND_WIDTH,
  BASE_LEVEL,
  MIN_LEVEL_SIZE,
  type Ceiling,
  type CeilingGridStart,
  type CeilingLevel,
  type CeilingLevelShape,
  type CeilingRing,
} from '../../ceiling/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';
import { validRing } from './ring.ts';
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
  carryEdges(
    c,
    withLevels(
      c,
      levelsOf(c).map((l) => (l.id === next.id ? next : l)),
    ),
  );

/** Počátek rastru úrovně; od středu je výchozí a neukládá se. */
export function startedAt(c: Ceiling, levelId: Id, start: CeilingGridStart): Ceiling {
  const put = <T extends { readonly gridStart?: CeilingGridStart }>(x: T): T => {
    const { gridStart: _old, ...rest } = x;
    return (start === 'center' ? rest : { ...rest, gridStart: start }) as T;
  };
  if (levelId === BASE_LEVEL) return put(c);
  return withLevels(
    c,
    levelsOf(c).map((l) => (l.id === levelId ? put(l) : l)),
  );
}

export function needGrid(m: Model, ceilingId: Id, levelId: Id): void {
  const kind = solvedOf(m, ceilingId).levels.find((l) => l.id === levelId)?.type.panel?.kind;
  if (kind !== 'tile' && kind !== 'slat')
    fail('invalid', 'Úroveň nemá kazety ani lamely, rastr nejde nastavit');
}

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
export function ownShape(r: CeilingRing): CeilingLevelShape {
  const ring = validRing(r.points, r.bulges, r.radius);
  const b = ringBox(ring);
  if (Math.min(b.x1 - b.x0, b.y1 - b.y0) < MIN_LEVEL_SIZE - 0.01)
    fail('invalid', `Úroveň musí mít aspoň ${MIN_LEVEL_SIZE} mm na šířku i na hloubku`);
  return { kind: 'own', ...ring };
}

/** Tvar roztažený do jiného obdélníku; oblouky snesou jen stejnoměrné zvětšení. Větší poloměr se zmenší sám. */
export function fittedShape(r: CeilingRing, from: LevelBox, to: LevelBox): CeilingLevelShape {
  const [kx, ky] = [(to.x1 - to.x0) / (from.x1 - from.x0), (to.y1 - to.y0) / (from.y1 - from.y0)];
  if (hasArcs(r) && Math.abs(kx - ky) > 1e-6)
    fail('invalid', 'Tvar s oblouky jde jen zvětšit celý. Zadejte jen šířku, nebo jen hloubku.');
  const shape = ownShape(ringOf(fitted(r.points, from, to), r.bulges));
  return r.radius ? ({ ...shape, radius: r.radius } as CeilingLevelShape) : shape;
}

export const boxOfLevel = (l: CeilingLevel): { ring: CeilingRing; box: LevelBox } =>
  l.shape.kind === 'own'
    ? { ring: l.shape, box: ringBox(l.shape) }
    : fail('invalid', 'Pás po obvodu má jen šířku, posunout ani natáhnout nejde');
