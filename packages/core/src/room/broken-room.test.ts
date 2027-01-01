// Fronta K6-3: místnost s nečíslem v datech (jen z poškozeného souboru) nesmí vzít s sebou ostatní místnosti
// podlaží – kresbu, výběr, výkaz ani údaje. Vynechá se jen ona a zapíše se se svým id.
import { beforeAll, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { selectableRoomStamps } from './pick.ts';
import { modelCheck } from '../queries/check.ts';
import { roomList } from '../queries/rooms.ts';
import { elementInfo } from '../selection/element-info.ts';
import {
  COVERINGS_SCHEDULE,
  ROOM_FINISHES_SCHEDULE,
  ROOMS_SCHEDULE,
  TILES_SCHEDULE,
} from '../schedule/defaults.ts';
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

  it(`${P}: geometrie ostatních místností je stejná, vadná má stav invalid bez obrysu`, () => {
    const all = allRoomGeometry(bad);
    expect(all.get(roomId)).toMatchObject({ state: 'invalid', outline: [], area: 0 });
    for (const [id, g] of allRoomGeometry(house)) if (id !== roomId) expect(all.get(id), id).toEqual(g);
  });

  it(`${P}: výkazy místností, úprav i povrchů mají ostatní řádky stejné; vadná má Kontrolu „vadné údaje“`, () => {
    for (const def of [ROOMS_SCHEDULE, ROOM_FINISHES_SCHEDULE, COVERINGS_SCHEDULE, TILES_SCHEDULE]) {
      const d = {
        ...def,
        filters: undefined,
        groupBy: [],
        fields: [...new Set([...def.fields, 'number', 'check'])],
      };
      const cells = (m: Model) =>
        computeSchedule(m, d as typeof def)
          .rows.filter((r) => r.kind === 'item')
          .map((r) => r.cells);
      const [good, now] = [cells(house), cells(bad)];
      const row = now.find((c) => c['check'] === 'vadné údaje');
      expect(!!row, def.name).toBe(def.source === 'rooms');
      // Každý řádek ostatních místností zůstal (součtové řádky povrchů se mohou lišit o vadnou místnost).
      if (def.source === 'rooms') {
        const number = house.rooms[roomId]?.number;
        expect(now.filter((c) => c['number'] !== number)).toEqual(good.filter((c) => c['number'] !== number));
        expect(JSON.stringify(now)).not.toContain('NaN');
      } else expect(now.length > 0, def.name).toBe(good.length > 0);
    }
  });

  it(`${P}: dotaz room.list ji ukáže se stavem invalid; jde ji najít podle id a smazat`, () => {
    const list = roomList.run(bad, {}) as { id: string; state: string }[];
    expect(list).toHaveLength(Object.keys(bad.rooms).length);
    expect(list.filter((r) => r.state === 'invalid').map((r) => r.id)).toEqual([roomId]);
    expect(elementInfo(bad, roomId)).toMatchObject({ kind: 'room', state: 'invalid' });
    // Místo popisky se dá dál vybrat (rámečkem), i když se místnost nekreslí.
    const view = bad.views[viewId]!;
    expect(selectableRoomStamps(bad, view).length).toBe(selectableRoomStamps(house, view).length);
    const editor = new Editor(bad, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    expect(editor.execute('selection.delete', { roomIds: [roomId] }).ok).toBe(true);
    expect(drawView(editor.model, viewId).skipped).toEqual([]);
  });
});

describe('nálezy z praxe 1. 1. 2027 / 6a: nespočítaná místnost je vidět v Kontrole', () => {
  it('nález jmenuje místnost i důvod a hlásí se jen na jejím podlaží; zdravý dům ho nemá', () => {
    const broken = (m: Model, storeyId?: string) =>
      modelCheck.run(m, storeyId ? { storeyId } : {}).filter((i) => i.kind === 'roomBroken');
    const r = bad.rooms[roomId]!;
    expect(broken(house)).toEqual([]);
    expect(broken(bad)).toHaveLength(1);
    expect(broken(bad, r.storeyId)[0]).toMatchObject({ wallIds: [roomId], at: r.seed });
    expect(broken(bad)[0]!.message).toContain(r.number);
    expect(broken(bad)[0]!.message).toContain('NaN');
    const other = Object.keys(bad.storeys).find((id) => id !== r.storeyId)!;
    expect(broken(bad, other)).toEqual([]);
  });
});
