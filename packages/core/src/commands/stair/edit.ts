// Příkazy schodiště (S1): změna instance (čára, šířka, zalomení, výška, typ, stav) a smazání.
// Úchopy a info box (S2) budou psát přes stair.update (základ 6).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Stair } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withLineFootprint } from './intent.ts';
import {
  checkStair,
  cornersFor,
  GROUP,
  heightFrom,
  STAIR_FIELDS,
  stairOf,
  supportsFrom,
  type StairFields,
} from './shared.ts';

const LINE_KEYS = ['points', 'lineAt', 'width', 'corners', 'landingDepth'] as const;

interface UpdateParams extends StairFields {
  stairId: Id;
  points?: Vec2[];
  storeyId?: Id;
}

export const stairUpdate = defineCommand<UpdateParams>({
  name: 'stair.update',
  label: 'Upravit schodiště',
  description:
    'Změní schodiště stairId: čáru points, podlaží storeyId, typ, polohu čáry lineAt, šířku ramene, zalomení ' +
    'corners (podesta / zabíhavé stupně na každém lomu), metodu vyrovnání winderMethod, hloubku mezipodesty, posun spodku, výšku (height číslo = pevná, null = do podlaží nad), ' +
    'zábradlí po nakreslení, stav, stěnu konzolového schodiště wallId. Čára, šířka, lineAt, corners nebo ' +
    'landingDepth vytvoří stopu znovu z čáry; jinak stopa zůstává (je pevná) a stupně se v ní přepočítají – ' +
    'co nevyjde (např. po změně výšky), vrátí stair.check s opravami.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', typeId: 'STAIR_TYPE_ID' },
    { stairId: 'STAIR_ID', railings: 'none' },
  ],
  params: S.object(
    {
      stairId: S.id,
      storeyId: S.id,
      points: { type: 'array', items: S.point, minItems: 2 },
      ...STAIR_FIELDS,
    },
    ['stairId'],
  ),
  run(model, p) {
    const old = stairOf(model, p.stairId);
    const storeyId = p.storeyId ?? old.storeyId;
    if (!model.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje`);
    if (p.typeId && !model.stairTypes[p.typeId]) fail('not-found', `Typ schodiště ${p.typeId} neexistuje`);
    const points = p.points?.map((q) => ({ x: q.x, y: q.y })) ?? old.points;
    const s: Stair = {
      ...old,
      storeyId,
      points,
      typeId: p.typeId ?? old.typeId,
      lineAt: p.lineAt ?? old.lineAt,
      width: p.width ?? old.width,
      // Zalomení zůstanou při posunu bodů (úchop); jiný počet bodů = nové lomy s podestou.
      corners: cornersFor(points, p.corners, points.length === old.points.length ? old.corners : []),
      winderMethod: p.winderMethod ?? old.winderMethod,
      landingDepth: p.landingDepth ?? old.landingDepth,
      height: heightFrom(storeyId, p, old.height),
      railings: p.railings ?? old.railings,
      status: p.status ?? old.status,
      supports: p.supports ? supportsFrom(p.supports) : old.supports,
      startFooting: p.startFooting === undefined ? old.startFooting : p.startFooting,
      wallId: p.wallId === undefined ? old.wallId : p.wallId,
    };
    // Čára, šířka nebo lomy = stopa z čáry znovu (rychlé vytvoření); jinak stopa zůstává (je pevná).
    const line = LINE_KEYS.some((k) => p[k] !== undefined);
    if (line && old.footprintFrom === 'zones' && !p.points)
      fail(
        'invalid',
        'Schodiště má stopu zadanou po zónách: šířku, polohu čáry a lomy mění stair.setFootprint (nové points stopu vytvoří znovu z čáry)',
      );
    const next = checkStair(model, line ? withLineFootprint(model, s) : s);
    return { model: { ...model, stairs: { ...model.stairs, [s.id]: next } } };
  },
});

export const stairDelete = defineCommand<{ stairIds: Id[] }>({
  name: 'stair.delete',
  label: 'Smazat schodiště',
  description: 'Smaže schodiště stairIds (typ zůstane v projektu).',
  group: GROUP,
  examples: [{ stairIds: ['STAIR_ID'] }, { stairIds: ['STAIR_ID', 'STAIR_ID_2'] }],
  params: S.object({ stairIds: { type: 'array', items: S.id, minItems: 1 } }, ['stairIds']),
  run(model, p) {
    p.stairIds.forEach((id) => stairOf(model, id));
    const gone = new Set(p.stairIds);
    const stairs = Object.fromEntries(Object.entries(model.stairs).filter(([id]) => !gone.has(id)));
    return { model: { ...model, stairs } };
  },
});
