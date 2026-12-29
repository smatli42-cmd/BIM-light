// Dotaz pro AI a panel místnosti: zařizovací předměty na stěnách místnosti, jejich osy a vývody (docs/navrh-zarizovaci-
// predmety.md, Z3). Stejná data kreslí výkres koupelny i kóty v půdorysu.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { roomOf } from '../commands/room/room.ts';
import { fixtureDimState, fixtureWalls } from '../fixture/dim-plan.ts';
import { viewFixtureDims } from '../fixture/dim-groups.ts';
import { viewOf } from '../commands/lookup.ts';
import { hasDryerOnTop } from '../item/stacked.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const fixtureRoom = defineQuery<{ roomId: Id; viewId?: Id }, unknown>({
  name: 'fixture.room',
  label: 'Zařizovací předměty místnosti',
  description:
    'Zařizovací předměty a spotřebiče na rovných stěnách místnosti: walls = stěny v pořadí pohledů A, B… (mark, wallId, ' +
    'side, length) a na nich items (itemId, name, mark, marks = osy a kraje v mm od levého rohu při pohledu na stěnu z ' +
    'místnosti, outlets = vývody: kind hot / cold / drain, u od levého rohu, z nad podlahou; heights = kótované výšky). ' +
    'dims = jsou osy v půdorysu okótované (none / some / all, příkaz fixture.dimension; s viewId jen kóty, které ten půdorys ukazuje), stacked = na pračce stojí sušička, drawings = výkresy místnosti ' +
    's předměty (roomElevation.create s fixtures).',
  group: 'Nábytek',
  params: S.object({ roomId: S.id, viewId: S.id }, ['roomId']),
  run(m, p) {
    const room = roomOf(m, p.roomId);
    const view = p.viewId ? viewOf(m, p.viewId) : undefined;
    if (view && view.storeyId !== room.storeyId)
      fail('invalid-params', 'Pohled viewId je jiného podlaží než místnost');
    return {
      walls: fixtureWalls(m, room).map(({ panel, span, items }) => ({
        ...{ mark: panel.mark, wallId: panel.wallId, side: panel.side, length: r1(span.length) },
        items: items.map(({ it, marks, outlets }) => ({
          itemId: it.id,
          name: m.itemTypes[it.typeId]?.name ?? '',
          mark: m.itemTypes[it.typeId]?.mark ?? '',
          ...(hasDryerOnTop(m, it) && { stacked: true }),
          marks: marks.map((k) => r1(k.u)),
          outlets: (outlets?.outlets ?? []).map((o) => ({
            ...{ kind: o.kind, u: r1((outlets?.u ?? 0) + o.shift), z: r1(o.z) },
          })),
          heights: outlets?.heights ?? [],
        })),
      })),
      dims: fixtureDimState(m, room, view && viewFixtureDims(m, room.id, view)),
      drawings: Object.values(m.roomElevations)
        .filter((e) => e.roomId === room.id && e.fixtures)
        .map((e) => e.id),
    };
  },
});
