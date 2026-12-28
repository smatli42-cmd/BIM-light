// Testovací koupelna 3 000 × 2 000 (jen testy): na stěně zleva sprcha 900 s baterií na boční stěně, WC osou 450 od ní a
// umyvadlo osou 600 od WC (rozměry makety Výkres koupelny).
import { must, start } from '../ai/scenario-helpers.ts';
import type { Vec2 } from '../geometry/index.ts';

const p = (x: number, y: number): Vec2 => ({ x, y });

export function mockupBath() {
  const c = start();
  const [left, top, right] = c.ai
    .call<string[]>('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
      points: [p(0, 0), p(0, 2000), p(3000, 2000), p(3000, 0)],
    })
    .map((w) => must(w));
  const [roomId] = c.ai.call<string[]>('room.create', {
    ...{ storeyId: c.storeyId, point: p(1500, 1000), name: 'Koupelna' },
  });
  const place = (template: string, from: string, axis: number, o: object = {}) =>
    must(
      c.ai.call<string[]>('item.place', {
        ...{ template, along: { wall: must(top), from, axis }, ...o },
      })[0],
    );
  const shower = place('shower', 'left', 450);
  const wc = place('wcWall', 'left', 1350);
  const basin = place('washbasin', 'left', 1950);
  return {
    ...c,
    ...{
      left: must(left),
      top: must(top),
      right: must(right),
      roomId: must(roomId),
      place,
      shower,
      wc,
      basin,
    },
  };
}
