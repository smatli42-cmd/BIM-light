// Prvek vyloučený z instance skupiny v IFC není, ale tvar sousedů je stejný jako ve výkrese (skupiny-rozbor 8:
// „Napojení stěn se počítají z celého modelu“) – revize 2026-12-24 RV-39.
import { expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import type { Model } from '@bim-light/core';
import { vec } from '../../core/src/geometry/index.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';
import { ifcReader } from './testing.ts';

it('skupiny-rozbor 8: vyloučená stěna v IFC nezmění délku sousední stěny ani plochu místnosti', async () => {
  const f = fixture();
  const points = [vec(0, 0), vec(5000, 0), vec(5000, 4000), vec(0, 4000)];
  const walls = f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points,
    closed: true,
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2500, 2000) });
  const [out = '', next = ''] = walls;
  const read = await ifcReader();
  const state = (m: Model) => {
    const ifc = read(exportIfc(m));
    const wall = ifc.byGlobalId(WebIFC.IFCWALL).get(next);
    const room = ifc.byGlobalId(WebIFC.IFCSPACE).get(roomId);
    const body = (id: unknown) => Math.round(ifc.body(Number(id)).volume / 1e6);
    const r = {
      out: ifc.byGlobalId(WebIFC.IFCWALL).has(out),
      wall: body(wall?.expressID),
      room: room ? body(room.expressID) : null,
    };
    ifc.close();
    return r;
  };
  const before = state(f.model);
  expect(before.out).toBe(true);
  const other = f.line(vec(9000, 0), vec(9000, 4000));
  const [groupId] = f.run('group.create', { memberIds: [out, other], name: 'Stěny' });
  f.run('group.exclude', { groupId, memberIds: [out] });
  expect(state(f.model)).toEqual({ ...before, out: false });
});
