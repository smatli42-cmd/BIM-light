// Řada zařízení v podhledu na přesné míry (podhledy P7, akceptační list 1 až 3): nová řada se rozdělí sama a jejích šest čísel
// jde potom měnit na jednom místě. Řada se neukládá, čte se z poloh kusů (ceiling-fixture/row.ts).
import { ensureFixtureType, type FixtureKind } from '../../ceiling-fixture/library.ts';
import {
  autoRow,
  changedRow,
  frameAt,
  readRow,
  ROW_KEYS,
  ROW_LIMIT,
  rowPoints,
  rowProblem,
  type RowFrame,
  type RowSpec,
} from '../../ceiling-fixture/row.ts';
import { fixtureBody } from '../../ceiling-fixture/place.ts';
import type { ElectroElement, ElectroType, FixtureSizes } from '../../electro/types.ts';
import { dot, sub, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { putElectro } from '../electro/shared.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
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
import { GROUP } from './shared.ts';

/** Rozměr kusu podél řady a napříč. */
function sizeOf(m: Model, el: ElectroElement, t: ElectroType): readonly [number, number] {
  const b = fixtureBody(m, el, t);
  return [b.width, b.depth];
}

const whole = (description: string) => S.number(description, { minimum: 1, maximum: ROW_LIMIT });
const ROW_SCHEMA = {
  count: whole('kusů v řadě'),
  rows: whole('počet řad'),
  edge: S.number('od stěny k ose první v řadě (mm); rozteč se dopočítá', { minimum: 0 }),
  spacing: S.number('rozteč v řadě (mm); kraje se dopočítají stejné', { minimum: 0 }),
  side: S.number('od stěny k ose první řady (mm); další řady jsou souměrně', { minimum: 0 }),
  rowSpacing: S.number('mezi řadami (mm); kraje se dopočítají stejné', { minimum: 0 }),
};
const HOW =
  'Řada je vždy souměrná: count = kusů v řadě, rows = počet řad, edge = od stěny k první, spacing = rozteč (zadej ' +
  'edge, nebo spacing, druhé se dopočítá), side = od stěny k řadě, rowSpacing = mezi řadami (stejně side, nebo rowSpacing). ';

/** Zadaná čísla řady; dvě, která se dopočítávají navzájem, najednou nejdou. */
function wanted(p: Partial<RowSpec>): Partial<RowSpec> {
  if (p.edge !== undefined && p.spacing !== undefined)
    fail('invalid-params', 'Zadej edge, nebo spacing, druhé se dopočítá');
  if (p.side !== undefined && p.rowSpacing !== undefined)
    fail('invalid-params', 'Zadej side, nebo rowSpacing, druhé se dopočítá');
  return Object.fromEntries(ROW_KEYS.flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])));
}

/** Řada v mezích; jinak chyba slovy pro uživatele. */
function checked(f: RowFrame, z: RowSpec, size: readonly [number, number]): RowSpec {
  const problem = rowProblem(f, z, size);
  return problem ? fail('invalid', problem) : z;
}

/** Každý kus musí být v podhledu nebo v místnosti (místnost do L). */
function placed(m: Model, of: Parameters<typeof checkSpot>[1], points: readonly Vec2[]): readonly Vec2[] {
  for (const q of points) checkSpot(m, of, q);
  return points;
}

export const ceilingArrayFixtures = defineCommand<
  Partial<RowSpec> & FixtureSizes & { storeyId: Id; point: Vec2; kind?: FixtureKind; status?: Status }
>({
  name: 'ceiling.arrayFixtures',
  label: 'Řada bodovek',
  description:
    'Rozmístí do podhledu řadu bodovek (nebo jiného kind) na přesné míry. point = kde řada má být: jde podél nejbližší ' +
    'hrany úrovně a od ní se měří side; počet se bez count navrhne po 1 200 mm a řada se rozdělí po celé délce úrovně. ' +
    HOW +
    'Čísla hotové řady čte ceiling.fixtureRow a mění ceiling.setFixtureRow.',
  group: GROUP,
  icon: 'ceiling',
  examples: [{ storeyId: 'STOREY_ID', point: { x: 2500, y: 800 }, count: 4, side: 800, spacing: 1200 }],
  params: S.object(
    {
      ...{ storeyId: S.id, point: S.point, kind: KIND_SCHEMA, ...ROW_SCHEMA, ...SIZE_SCHEMA },
      status: S.enumOf(STATUSES, 'stav; chybí = nový'),
    },
    ['storeyId', 'point'],
  ),
  run(m, p, ctx) {
    const kind = p.kind ?? 'spot';
    const { model, type } = ensureFixtureType(m, kind);
    const of = { storeyId: storeyOf(m, p.storeyId).id, status: p.status ?? 'new', variant: ctx.variant };
    checkSpot(model, of, p.point);
    const f = frameAt(model, of, p.point) ?? fail('invalid', 'Tady není plocha, ve které by řada mohla být');
    const spec = changedRow(f, autoRow(f, dot(sub(p.point, f.origin), f.v)), wanted(p));
    const angle = angleOf(f.u);
    const make = (point: Vec2) => sized(newFixture(type, { ...of, point, angle, kind }, ctx), type, p);
    const size = sizeOf(model, make(p.point), type);
    const els = placed(model, of, rowPoints(f, checked(f, spec, size))).map(make);
    return { model: putElectro(model, els), created: els.map((e) => e.id) };
  },
});

export const ceilingSetFixtureRow = defineCommand<Partial<RowSpec> & { fixtureIds: Id[]; along?: Vec2 }>({
  name: 'ceiling.setFixtureRow',
  label: 'Míry řady v podhledu',
  description:
    'Změní čísla řady nebo sítě stejných zařízení v podhledu; kusy zůstanou, přebytečné se smažou a chybějící doplní. ' +
    HOW +
    'Současná čísla vrací ceiling.fixtureRow. along = směr řady, když je řad víc než kusů v řadě.',
  group: GROUP,
  examples: [{ fixtureIds: ['FIXTURE_ID', 'FIXTURE_ID_2'], count: 5, side: 800 }],
  params: S.object({ fixtureIds: FIXTURES_SCHEMA, along: S.point, ...ROW_SCHEMA }, ['fixtureIds']),
  run(m, p, ctx) {
    const [first] = p.fixtureIds.map((id) => fixtureOr(m, id));
    const row = readRow(m, p.fixtureIds, p.along);
    if (!first || !row) return fail('invalid', 'Vybraná zařízení neleží v pravidelné řadě');
    const { frame: f, ids } = row;
    const size = sizeOf(m, first.el, first.type);
    const points = placed(m, first.el, rowPoints(f, checked(f, changedRow(f, row.spec, wanted(p)), size)));
    const { host } = first.el;
    const angle = host.kind === 'free' ? host.angle : 0;
    const created: Id[] = [];
    const els = points.map((point, i) => {
      const was = m.electroElements[ids[i] ?? ''];
      if (was) return { ...was, host: { kind: 'free' as const, point, angle } };
      const id = ctx.newId();
      created.push(id);
      return { ...first.el, id, mark: '', host: { kind: 'free' as const, point, angle } };
    });
    const model = { ...m, electroElements: omitIds(m.electroElements, ids.slice(points.length)) };
    return { model: putElectro(model, els), created };
  },
});
