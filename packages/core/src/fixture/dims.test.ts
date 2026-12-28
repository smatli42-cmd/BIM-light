// Kóty na osy zařizovacích předmětů v půdorysu (docs/navrh-zarizovaci-predmety.md kap. 8 a 9, etapa Z3; akceptační list
// STAV-zarizovaci-predmety Z3, body 2 a 3).
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { dimensionLine } from '../dimension/align.ts';
import { measureDimension } from '../dimension/measure.ts';
import { pickOutlineRef } from '../dimension/outline-pick.ts';
import { fixtureDims, fixtureDimState } from './dim-plan.ts';
import { mockupBath } from './test-bath.ts';

const T = 'navrh-zarizovaci-predmety 8';

type Bath = ReturnType<typeof mockupBath>;
/** Kóty rovnoběžné se stěnou po řadách: [vzdálenost řady od líce y = 2000, čísla zleva]. */
function rows(c: Bath) {
  const m = c.ai.model();
  const out = new Map<number, [number, number][]>();
  for (const d of fixtureDims(m, c.roomId)) {
    const l = must(dimensionLine(m, d) ?? undefined);
    if (Math.abs(l.dir.x) < 0.9) continue;
    const y = Math.round(l.start.y);
    const x = Math.min(l.start.x, l.end.x);
    out.set(y, [...(out.get(y) ?? []), [x, Math.round(measureDimension(m, d))]]);
  }
  return [...out]
    .sort((a, b) => a[0] - b[0])
    .map(([y, v]) => [y, v.sort((a, b) => a[0] - b[0]).map((x) => x[1])]);
}

describe(`${T}: kóty na osy v půdorysu`, () => {
  it(`${T}: řetěz roh – sprcha – WC – umyvadlo – roh a za ním celková délka, obojí za stěnou`, () => {
    const c = mockupBath();
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const [chain, total] = rows(c);
    expect(chain?.[1]).toEqual([900, 450, 600, 1050]);
    expect(total?.[1]).toEqual([3000]);
    expect(Number(chain?.[0])).toBeGreaterThan(2150);
    const { scale } = must(Object.values(c.ai.model().views)[0]);
    expect(Number(total?.[0]) - Number(chain?.[0])).toBe(Math.max(190, 7 * scale));
    expect(fixtureDimState(c.ai.model(), must(c.ai.model().rooms[c.roomId]))).toBe('all');
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true, issues: [] });
  });

  it(`${T}: boční stěna sprchy má osu baterie, ne kraje koutu`, () => {
    const c = mockupBath();
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const m = c.ai.model();
    const side = fixtureDims(m, c.roomId)
      .filter((d) => Math.abs(must(dimensionLine(m, d) ?? undefined).dir.y) > 0.9)
      .map((d) => Math.round(measureDimension(m, d)))
      .sort((a, b) => a - b);
    expect(side).toEqual([600, 1400, 2000]);
  });

  it(`${T}: za stěnou je jiná místnost – řetěz i celková délka vedou uvnitř před předměty`, () => {
    const c = mockupBath();
    const point = (x: number, y: number) => ({ x, y });
    c.ai.call('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId },
      points: [point(0, 2000), point(0, 5000), point(3000, 5000), point(3000, 2000)],
    });
    c.ai.call('room.create', { storeyId: c.storeyId, point: point(1500, 3500), name: 'Ložnice' });
    c.ai.call('fixture.dimension', { roomId: c.roomId, distance: 200, spacing: 300 });
    const all = rows(c);
    // Nejhlubší předmět s osou je WC 530 od líce, sprchou smí kóta projít.
    const y = 2000 - 530 - 200;
    expect(all).toEqual([
      [y - 300, [3000]],
      [y, [900, 450, 600, 1050]],
    ]);
  });

  it(`${T}: kopie koupelny má svoje kóty – vypnutí u originálu je nesmaže a naopak`, () => {
    const c = mockupBath();
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const before = fixtureDims(c.ai.model(), c.roomId).length;
    const all = (k: 'elements' | 'items' | 'rooms' | 'dimensions') => Object.keys(c.ai.model()[k]);
    const copy = (rooms: string[]) => {
      c.ai.call('selection.copy', {
        ...{ wallIds: all('elements'), itemIds: all('items'), dimensionIds: all('dimensions') },
        ...{ roomIds: rooms, vector: { x: 0, y: 9000, z: 0 } },
      });
    };
    copy(all('rooms'));
    const twin = must(all('rooms').find((id) => id !== c.roomId));
    const state = (id: string) => fixtureDimState(c.ai.model(), must(c.ai.model().rooms[id]));
    expect([state(c.roomId), state(twin)]).toEqual(['all', 'all']);
    c.ai.call('fixture.dimension', { roomId: c.roomId, remove: true });
    expect([state(c.roomId), state(twin)]).toEqual(['none', 'all']);
    expect(all('dimensions')).toHaveLength(before);
  });

  it(`${T}: smazaná místnost vezme své kóty os s sebou, zamčená zůstane`, () => {
    const c = mockupBath();
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const keep = must(fixtureDims(c.ai.model(), c.roomId)[0]).id;
    c.ai.call('dimension.setLocked', { dimensionId: keep, locked: true });
    c.ai.call('room.delete', { roomIds: [c.roomId] });
    expect(Object.keys(c.ai.model().dimensions)).toEqual([keep]);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true, issues: [] });
  });

  it(`${T}: šikmý roh – řetěz začne až první osou, osamělý předmět mezi šikmými rohy řekne proč`, () => {
    const c = start();
    const p = (x: number, y: number) => ({ x, y });
    const walls = c.ai.call<string[]>('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.typeId, closed: true },
      points: [p(-800, 0), p(0, 2000), p(3000, 2000), p(3800, 0)],
    });
    const [roomId] = c.ai.call<string[]>('room.create', {
      ...{ storeyId: c.storeyId, point: p(1500, 1000), name: 'Koupelna' },
    });
    const place = (template: string, axis: number) =>
      c.ai.call('item.place', { template, along: { wall: walls[1], from: 'left', axis } });
    place('wcWall', 800);
    expect(c.ai.raw('fixture.dimension', { roomId }).error?.message).toMatch(/mezi šikmými rohy/);
    place('washbasin', 1500);
    c.ai.call('fixture.dimension', { roomId });
    const m = c.ai.model();
    expect(fixtureDims(m, must(roomId)).map((d) => Math.round(measureDimension(m, d)))).toEqual([700]);
  });

  it(`${T}: kóty jdou s předmětem, opakování je nahradí a remove smaže; ruční kóta zůstane`, () => {
    const c = mockupBath();
    const [own] = c.ai.call<string[]>('dimension.create', {
      ...{ kind: 'linear', viewId: Object.keys(c.ai.model().views)[0], offset: 300 },
      refs: [
        { outline: 'item', ownerId: c.wc, edge: 4 },
        { outline: 'item', ownerId: c.basin, edge: 4 },
      ],
    });
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    c.ai.call('item.update', { itemId: c.basin, point: { x: 2050, y: 2000 } });
    expect(rows(c)[0]?.[1]).toEqual([900, 450, 700, 950]);
    const count = fixtureDims(c.ai.model(), c.roomId).length;
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    expect(fixtureDims(c.ai.model(), c.roomId)).toHaveLength(count);
    c.ai.call('fixture.dimension', { roomId: c.roomId, remove: true });
    expect(Object.keys(c.ai.model().dimensions)).toEqual([own]);
    expect(Math.round(measureDimension(c.ai.model(), must(c.ai.model().dimensions[must(own)])))).toBe(700);
  });

  it(`${T}: nový předmět bez kóty se pozná, smazaný vezme kóty s sebou`, () => {
    const c = mockupBath();
    const state = () => fixtureDimState(c.ai.model(), must(c.ai.model().rooms[c.roomId]));
    expect(state()).toBe('none');
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const wall = { wall: c.right, from: 'left', axis: 1000 };
    c.ai.call('item.place', { template: 'radiator', along: wall });
    expect(state()).toBe('some');
    c.ai.call('item.delete', { itemIds: [c.wc] });
    expect(rows(c)[0]?.[1]).toEqual([900, 1050]);
    expect(state()).toBe('some');
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    expect([rows(c)[0]?.[1], state()]).toEqual([[900, 1050, 1050], 'all']);
    expect(c.ai.call('model.integrity', {})).toMatchObject({ ok: true, issues: [] });
  });

  it(`${T}: přepsání čísla kóty posune předmět po stěně`, () => {
    const c = mockupBath();
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const m = c.ai.model();
    const d = must(
      fixtureDims(m, c.roomId).find(
        (x) =>
          Math.round(measureDimension(m, x)) === 600 &&
          Math.abs(must(dimensionLine(m, x) ?? undefined).dir.x) > 0.9,
      ),
    );
    const moveRef = d.kind === 'linear' && 'ownerId' in d.refs[1] && d.refs[1].ownerId === c.basin ? 1 : 0;
    c.ai.call('dimension.setValue', { dimensionId: d.id, value: 650, moveRef });
    expect(must(c.ai.model().items[c.basin]).point.x).toBeCloseTo(2000, 3);
  });

  it(`${T}: nástroj Kóta chytne osu i kraj předmětu`, () => {
    const c = mockupBath();
    const m = c.ai.model();
    const view = must(Object.values(m.views)[0]);
    const at = (x: number, y: number) => pickOutlineRef(m, view, { x, y }, 20)?.ref;
    expect(at(1351, 1700)).toEqual({ outline: 'item', ownerId: c.wc, edge: 4 });
    expect(at(1651, 1800)).toEqual({ outline: 'item', ownerId: c.basin, edge: 0 });
  });

  it(`${T}: místnost bez předmětů kóty odmítne`, () => {
    const c = mockupBath();
    c.ai.call('item.delete', { itemIds: [c.wc, c.basin, c.shower] });
    expect(() => c.ai.call('fixture.dimension', { roomId: c.roomId })).toThrow(/žádný zařizovací předmět/);
  });
});
