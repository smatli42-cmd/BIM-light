// Kóty na osy zařizovacích předmětů v půdorysu (docs/navrh-zarizovaci-predmety.md kap. 8 a 9, etapa Z3; akceptační list
// STAV-zarizovaci-predmety Z3, body 2 a 3).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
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
    expect(Number(total?.[0]) - Number(chain?.[0])).toBe(190);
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
