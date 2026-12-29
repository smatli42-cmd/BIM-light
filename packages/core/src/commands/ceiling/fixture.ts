// Příkazy zařízení v podhledu (návrh podhledů P7): jeden kus, úprava a převzetí svítidel z elektra; řada je v fixture-row.ts.
// Posun, kopii a smazání mají společné s elektrem (selection.move, selection.copy, selection.delete).
import type { LevelSide } from '../../ceiling/level-box.ts';
import { adoptable } from '../../ceiling-fixture/adopt.ts';
import { fixtureGaps, movedTo, onAxis } from '../../ceiling-fixture/gaps.ts';
import { ensureFixtureType, type FixtureKind } from '../../ceiling-fixture/library.ts';
import { fixtures, type Fixture } from '../../ceiling-fixture/place.ts';
import { frameAt } from '../../ceiling-fixture/row.ts';
import { fixtureTile } from '../../ceiling-fixture/tile-spot.ts';
import type { ElectroElement, FixtureSizes } from '../../electro/types.ts';
import { dist, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putElectro } from '../electro/shared.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ceilingArrayFixtures, ceilingSetFixtureRow } from './fixture-row.ts';
import {
  angleOf,
  checkSpot,
  fixtureOr,
  FIXTURES_SCHEMA,
  KIND_SCHEMA,
  newFixture,
  SIZE_SCHEMA,
  sized,
} from './fixture-shared.ts';
import { solvedOf } from './level-shared.ts';
import { GROUP } from './shared.ts';

interface AddParams extends FixtureSizes {
  storeyId: Id;
  kind: FixtureKind;
  point: Vec2;
  angle?: number;
  tile?: boolean;
  status?: Status;
}

export const ceilingAddFixture = defineCommand<AddParams>({
  name: 'ceiling.addFixture',
  label: 'Zařízení do podhledu',
  description:
    'Vloží do podhledu bodovku, liniové nebo závěsné svítidlo, výustku, revizní dvířka nebo hlásič kouře do bodu point ' +
    '(osa kusu, mm). Výšku si bere z úrovně podhledu nad bodem, bez podhledu ze stropu místnosti; po smazání podhledu ' +
    'zůstane v místnosti. Zapuštěné kusy udělají v desce otvor. angle = natočení délky (°), chybí = podél nejbližší ' +
    'stěny. Svítidlo a hlásič jsou zároveň elektro prvek (electro.list), na výkrese elektro jsou na témže místě. ' +
    'V kazetách ho tile posune na střed kazety pod bodem. Řadu na přesné míry vloží ceiling.arrayFixtures.',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    { storeyId: 'STOREY_ID', kind: 'pendant', point: { x: 1900, y: 2300 }, hang: 900 },
    { storeyId: 'STOREY_ID', kind: 'vent', point: { x: 1800, y: 4250 }, width: 1000 },
  ],
  params: S.object(
    {
      ...{ storeyId: S.id, kind: KIND_SCHEMA, point: S.point, angle: S.number('natočení délky (°)') },
      ...SIZE_SCHEMA,
      tile: { type: 'boolean', description: 'na střed kazety pod bodem point' },
      status: S.enumOf(STATUSES, 'stav; chybí = nový'),
    },
    ['storeyId', 'kind', 'point'],
  ),
  run(m, p, ctx) {
    const { model, type } = ensureFixtureType(m, p.kind);
    const of = { storeyId: storeyOf(m, p.storeyId).id, status: p.status ?? 'new', variant: ctx.variant };
    checkSpot(model, of, p.point);
    const angle = p.angle ?? angleOf(frameAt(model, of, p.point)?.u ?? { x: 1, y: 0 });
    const el = sized(newFixture(type, { ...of, point: p.point, angle, kind: p.kind }, ctx), type, p);
    const m2 = putElectro(model, [el]);
    return { model: p.tile ? putElectro(m2, onTiles(m2, [fixtureOr(m2, el.id)])) : m2, created: [el.id] };
  },
});

/** Kusy na středech svých kazet; dva do jedné kazety nesednou, ani na kus, který v ní už je. */
function onTiles(m: Model, list: readonly Fixture[]): ElectroElement[] {
  const at = list.map(
    (x) => fixtureTile(m, x) ?? fail('invalid', 'Zařízení neleží v kazetách, střed kazety tu není'),
  );
  const moved = new Set(list.map((x) => x.el.id));
  const others = fixtures(m).filter((x) => !moved.has(x.el.id) && x.el.storeyId === list[0]?.el.storeyId);
  const taken = (p: Vec2, i: number) =>
    at.some((q, j) => j < i && dist(p, q) < 1) || others.some((x) => dist(p, x.at) < 1);
  if (at.some(taken)) fail('invalid', 'Dvě zařízení jsou ve stejné kazetě. Posuňte jedno do vedlejší.');
  return list.map(({ el }, i) =>
    el.host.kind === 'free' ? { ...el, host: { ...el.host, point: at[i] as Vec2 } } : el,
  );
}

const GAPS: readonly LevelSide[] = ['left', 'right', 'top', 'bottom'];

interface UpdateParams extends FixtureSizes, Partial<Record<LevelSide, number>> {
  fixtureIds: Id[];
  point?: Vec2;
  angle?: number;
  mark?: string;
  axis?: boolean;
  tile?: boolean;
}

/** Každý směr jen jednou, jinak by poslední hodnota tiše přepsala předchozí. */
function checkMove(p: UpdateParams) {
  const given = (a: LevelSide, b: LevelSide) => p[a] !== undefined && p[b] !== undefined;
  if (given('left', 'right') || given('top', 'bottom'))
    fail('invalid-params', 'Zadej left, nebo right a top, nebo bottom; druhý odstup se dopočítá');
  const ways = [
    p.point,
    p.axis || undefined,
    p.tile || undefined,
    GAPS.some((g) => p[g] !== undefined) || undefined,
  ];
  if (ways.filter((w) => w !== undefined).length > 1)
    fail('invalid-params', 'Polohu zadej jen jednou: point, axis, tile, nebo odstupy od stěn');
}

/** Nový bod kusu: zadaný, na odstup od stěny, nebo na osu úrovně. */
function movedPoint(m: Model, x: Fixture, p: UpdateParams): Vec2 {
  const at = p.axis ? onAxis(m, x) : (p.point ?? x.at);
  const gaps = fixtureGaps(m, x);
  return GAPS.reduce((q, side) => {
    const v = p[side];
    if (v === undefined) return q;
    return movedTo(q, gaps ?? fail('invalid', 'Zařízení neleží v místnosti, odstup od stěny nemá'), side, v);
  }, at);
}

export const ceilingUpdateFixture = defineCommand<UpdateParams>({
  name: 'ceiling.updateFixture',
  label: 'Upravit zařízení v podhledu',
  description:
    'Změní zařízení v podhledu: rozměry (width, depth, hang), natočení angle, označení mark. Polohu jen u jednoho ' +
    'kusu: point, odstup osy od stěny (left nebo right a top nebo bottom, mm), nebo axis = na osu úrovně. tile = každý z kusů na střed kazety, ve které je. Co není zadané, zůstane.',
  group: GROUP,
  examples: [{ fixtureIds: ['FIXTURE_ID'], left: 1200, top: 900 }],
  params: S.object(
    {
      ...{ fixtureIds: FIXTURES_SCHEMA, point: S.point, angle: S.number('natočení délky (°)') },
      ...Object.fromEntries(GAPS.map((g) => [g, S.number('odstup osy od stěny (mm)', { minimum: 0 })])),
      axis: { type: 'boolean', description: 'na osu úrovně' },
      tile: { type: 'boolean', description: 'na střed kazety' },
      mark: { type: 'string', description: 'označení' },
      ...SIZE_SCHEMA,
    },
    ['fixtureIds'],
  ),
  run(m, p) {
    const list = p.fixtureIds.map((id) => fixtureOr(m, id));
    const moves = p.axis || p.point || GAPS.some((g) => p[g] !== undefined);
    checkMove(p);
    if (moves && list.length > 1) fail('invalid', 'Polohu jde zadat jen u jednoho zařízení');
    const next = list.map((x) => {
      const { host } = x.el;
      if (host.kind !== 'free') return x.el;
      const point = moves ? movedPoint(m, x, p) : host.point;
      if (moves) checkSpot(m, x.el, point);
      const placed = { ...x.el, host: { ...host, point, angle: p.angle ?? host.angle } };
      return sized({ ...placed, mark: p.mark ?? x.el.mark }, x.type, p);
    });
    const out = putElectro(m, next);
    if (!p.tile) return { model: out };
    return {
      model: putElectro(
        out,
        onTiles(
          out,
          next.map((el) => fixtureOr(out, el.id)),
        ),
      ),
    };
  },
});

export const ceilingAdoptFixtures = defineCommand<{ ceilingId: Id }>({
  name: 'ceiling.adoptFixtures',
  label: 'Převzít svítidla z elektra',
  description:
    'Stropní svítidla a hlásiče vložené dřív v elektru pod podhledem se začnou držet podhledu: ukážou se v pohledu na ' +
    'strop, v řezu a ve 3D. Žádné nové nevzniknou, na výkrese elektro zůstanou, kde jsou.',
  group: GROUP,
  params: S.object({ ceilingId: S.id }, ['ceilingId']),
  run(m, p) {
    const list = adoptable(m, solvedOf(m, p.ceilingId));
    if (!list.length) fail('invalid', 'Pod podhledem žádné další stropní svítidlo z elektra není');
    return {
      model: putElectro(
        m,
        list.map((el) => ({ ...el, inCeiling: true as const })),
      ),
    };
  },
});

export const CEILING_FIXTURE_COMMANDS = [
  ceilingAddFixture,
  ceilingArrayFixtures,
  ceilingSetFixtureRow,
  ceilingUpdateFixture,
  ceilingAdoptFixtures,
] as const;
