// Fronta K6-3: místnost s nečíslem v datech (jen z poškozeného souboru) nesmí vzít s sebou ostatní místnosti
// podlaží – kresbu, výběr, výkaz ani údaje. Vynechá se jen ona a zapíše se se svým id.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { allRoomGeometry } from './queries.ts';

const P = 'fronta K6-3';
let house: Model;
let bad: Model;
let roomId = '';
let viewId = '';
beforeAll(() => {
  house = buildSample(findSample('dum')!, sequentialIds());
  const view = Object.values(house.views).find((v) => v.storeyId)!;
  const room = Object.values(house.rooms).find((r) => r.storeyId === view.storeyId)!;
  [roomId, viewId] = [room.id, view.id];
  const broken = { ...room, floorOffset: Number.NaN };
  bad = { ...house, rooms: { ...house.rooms, [room.id]: broken } } as unknown as Model;
});

const roomIds = (m: Model) =>
  new Set(
    drawView(m, viewId)
      .primitives.map((p) => p.source.elementId)
      .filter((id): id is string => !!id && !!m.rooms[id]),
  );

describe(`${P}: jedna vadná místnost`, () => {
  it(`${P}: kresba půdorysu vynechá jen ji a zapíše ji s id; ostatní místnosti zůstanou`, () => {
    const good = roomIds(house);
    expect(good.size).toBeGreaterThan(2);
    expect(drawView(bad, viewId).skipped?.map((s) => [s.kind, s.id])).toEqual([['room', roomId]]);
    good.delete(roomId);
    expect(roomIds(bad)).toEqual(good);
  });

  it(`${P}: geometrie ostatních místností je stejná, vadná v seznamu chybí`, () => {
    const all = allRoomGeometry(bad);
    expect(all.has(roomId)).toBe(false);
    for (const [id, g] of allRoomGeometry(house)) if (id !== roomId) expect(all.get(id), id).toEqual(g);
  });
});
