// Společné pro příkazy zařízení v podhledu: schémata, nový kus, rozměry a kontrola místa.
import { FIXTURE_KINDS, kindLength, typeBody, type FixtureKind } from '../../ceiling-fixture/library.ts';
import { ceilingOver, fixtureOf, roomAt, type Fixture } from '../../ceiling-fixture/place.ts';
import type { ElectroElement, ElectroType, FixtureSizes } from '../../electro/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model, Status } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';

export const KIND_SCHEMA = S.enumOf(
  FIXTURE_KINDS,
  'druh: spot = bodovka, linear = liniové svítidlo, pendant = závěsné svítidlo, vent = výustka, access = revizní dvířka, smoke = hlásič kouře',
);
export const SIZE_SCHEMA = {
  width: S.number('průměr kulatého, nebo délka obdélníkového zařízení (mm)', { minimum: 20, maximum: 6000 }),
  depth: S.number('šířka obdélníkového zařízení (mm)', { minimum: 10, maximum: 6000 }),
  hang: S.number('závěsné svítidlo: spodek pod podhledem (mm)', { minimum: 50, maximum: 6000 }),
};
export const FIXTURES_SCHEMA = {
  type: 'array' as const,
  minItems: 1,
  items: S.id,
  description: 'zařízení v podhledu (ceiling.fixtures)',
};

/** Zadané rozměry kusu; délka liniového svítidla je společná s elektrem. */
export function sized(el: ElectroElement, t: ElectroType, p: FixtureSizes): ElectroElement {
  const b = typeBody(t);
  if (p.hang !== undefined && b.hang === undefined) fail('invalid', `${t.name} není závěsné`);
  if (p.depth !== undefined && b.round) fail('invalid', `${t.name} je kulaté, zadej jen width`);
  const linear = t.symbol.kind === 'linear';
  const body = {
    ...el.body,
    ...(p.width !== undefined && !linear && { width: p.width }),
    ...(p.depth !== undefined && { depth: p.depth }),
    ...(p.hang !== undefined && { hang: p.hang }),
  };
  return {
    ...el,
    ...(Object.keys(body).length && { body }),
    ...(p.width !== undefined && linear && { length: p.width }),
  };
}

/** Nový kus druhu v bodě. */
export function newFixture(
  t: ElectroType,
  of: { storeyId: Id; status: Status; point: Vec2; angle: number; kind: FixtureKind | null },
  ctx: CommandContext,
): ElectroElement {
  const length = of.kind && kindLength(of.kind);
  return {
    ...{ id: ctx.newId(), ifcClass: t.ifcClass, category: 'electrical' },
    ...{ discipline: t.family === 'ceiling' ? 'architecture' : 'electrical' },
    ...{ status: of.status, variant: ctx.variant, storeyId: of.storeyId, typeId: t.id },
    ...{ host: { kind: 'free', point: of.point, angle: of.angle }, mark: '', inCeiling: true },
    ...(length && { length }),
  };
}

export const angleOf = (u: Vec2): number => Math.round(((Math.atan2(u.y, u.x) * 180) / Math.PI) * 100) / 100;

/** Bod musí být pod podhledem nebo v místnosti. */
export function checkSpot(m: Model, of: Pick<ElectroElement, 'storeyId' | 'status' | 'variant'>, p: Vec2) {
  if (!ceilingOver(m, of, p) && !roomAt(m, of, p))
    fail('invalid', 'Bod leží mimo podhled i místnost. Zařízení patří do podhledu.');
}

export const fixtureOr = (m: Model, id: Id): Fixture =>
  fixtureOf(m, m.electroElements[id]) ?? fail('not-found', `Zařízení v podhledu ${id} neexistuje`);
