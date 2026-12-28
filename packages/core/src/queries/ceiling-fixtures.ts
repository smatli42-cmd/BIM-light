// Dotazy na zařízení v podhledu (podhledy P7): seznam s výškou z úrovně a čísla řady. Totéž ukazuje panel.
import { fixtureGaps } from '../ceiling-fixture/gaps.ts';
import { fixtureLabel } from '../ceiling-fixture/label.ts';
import { fixtureKindOf } from '../ceiling-fixture/library.ts';
import { fixtureClear, fixturePlace, fixtures } from '../ceiling-fixture/place.ts';
import { readRow, ROW_KEYS, fixtureRowOf } from '../ceiling-fixture/row.ts';
import type { LevelGaps } from '../ceiling/level-box.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const gapsOf = (g: LevelGaps | null) =>
  g && { left: r1(g.left), right: r1(g.right), top: r1(g.top), bottom: r1(g.bottom) };

export const ceilingFixturesQuery = defineQuery<{ storeyId?: string; ceilingId?: string }, unknown>({
  name: 'ceiling.fixtures',
  label: 'Zařízení v podhledu',
  description:
    'Bodovky, svítidla, výustky, dvířka a hlásiče v podhledu: kind (null = jiné svítidlo převzaté z elektra), name s ' +
    'rozměrem, point, angle, width, depth, hang (mm), ceilingId a levelId, on (board = deska podhledu, cove = otevřený ' +
    'kaslík, slab = strop bez podhledu), level = výška plochy, na které drží, nad podlahou, clear = nejnižší bod nad ' +
    'podlahou, gaps = odstupy osy od stěn a row = id celé řady, do které patří.',
  group: 'Podhledy',
  params: S.object({ storeyId: S.id, ceilingId: S.id }, []),
  run(m, p) {
    const all = fixtures(m).filter((x) => !p.storeyId || x.el.storeyId === p.storeyId);
    return all.flatMap((x) => {
      const place = fixturePlace(m, x);
      if (p.ceilingId && place.ceilingId !== p.ceilingId) return [];
      const { body, el } = x;
      return [
        {
          ...{ id: el.id, storeyId: el.storeyId, kind: fixtureKindOf(x.type), name: fixtureLabel(x) },
          ...{ mark: el.mark, status: el.status, point: { x: r1(x.at.x), y: r1(x.at.y) } },
          angle: el.host.kind === 'free' ? el.host.angle : 0,
          ...{ width: r1(body.width), depth: r1(body.depth), hang: body.hang ?? null },
          ...{ ceilingId: place.ceilingId, levelId: place.levelId, on: place.on },
          ...{ level: r1(place.level - place.floor), clear: r1(fixtureClear(x, place)) },
          ...{ gaps: gapsOf(fixtureGaps(m, x)), row: fixtureRowOf(m, el.id) },
        },
      ];
    });
  },
});

export const ceilingFixtureRowQuery = defineQuery<
  { fixtureIds: string[]; along?: { x: number; y: number } },
  unknown
>({
  name: 'ceiling.fixtureRow',
  label: 'Míry řady v podhledu',
  description:
    'Čísla řady stejných zařízení v podhledu: count, rows, edge = od stěny k první, spacing = rozteč, side = od stěny k ' +
    'řadě, rowSpacing = mezi řadami, length a width = rozměr pole, ve kterém řada je (mm), walls = měří se od stěn ' +
    '(jinak od kraje úrovně), along = směr řady. Mění je ceiling.setFixtureRow.',
  group: 'Podhledy',
  params: S.object(
    { fixtureIds: { type: 'array', minItems: 2, items: S.id, description: 'kusy řady' }, along: S.point },
    ['fixtureIds'],
  ),
  run(m, p) {
    const r = readRow(m, p.fixtureIds, p.along) ?? fail('invalid', 'Zařízení neleží v pravidelné řadě');
    return {
      ...Object.fromEntries(ROW_KEYS.map((k) => [k, r1(r.spec[k])])),
      ...{ length: r1(r.frame.length), width: r1(r.frame.width), walls: r.frame.walls, along: r.frame.u },
    };
  },
});
