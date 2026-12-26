// Tah a umístění nohy stolu v editoru (připomínka uživatele 2026-12-26 / nohy 3 a 4): přichycení, živé míry od hran
// desky, co se ukáže, to příkaz udělá.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { planBar } from './table-bar-add.ts';
import { barDims, barRing, dragBar, isMovableBar, snapNewBar } from './table-leg-drag.ts';
import type { Cabinet } from './types.ts';

const P = 'nohy stolu 3';

function table(more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(500, 300), angle: 30, width: 2000, depth: 800, height: 750 };
  const [id] = f.run('cabinet.createTable', { ...at, base: 'legs', ...more });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const part = (gen: string) => c().profileParts!.find((p) => p.gen === `table:${gen}`)!;
  return { f, id: id as string, c, part };
}
const one = { all: false, free: false, tol: 15 };

describe(P, () => {
  it(`${P}: noha se přichytí na osu, do řady a souměrně k protější, jinak po 5 mm od kraje`, () => {
    const { f, id, c, part } = table();
    const fl = part('leg:fl');
    const drag = (x: number, y: number, o: object = {}) =>
      dragBar(f.model, c(), fl, { x, y }, { ...one, ...o });
    expect(drag(1008, 392)).toEqual({
      x: 1000,
      y: 400,
      label: 'osa stolu',
    });
    expect(drag(212, 77)).toMatchObject({ x: 210, y: 70 });
    f.run('cabinet.setTableLeg', { cabinetId: id, partId: part('leg:fr').id, x: 1700 });
    expect(drag(308, 200)?.label).toMatch(/souměrně/);
    expect(drag(308, 200)?.x).toBe(300);
    expect(drag(308.4, 200, { free: true })?.x).toBe(308);
    // Se všemi jdou ostatní s ní – k nim se nechytá.
    expect(drag(308, 203, { all: true })).toEqual({ x: 310, y: 205, label: '' });
    expect(dragBar(f.model, c(), fl, { x: -80 }, one)?.x).toBe(20);
  });

  it(`${P}: míry od hran desky v pohledech, uprostřed k oběma krajům`, () => {
    const { f, id, c, part } = table();
    const dims = (v: 'front' | 'section' | 'plan', gen: string) =>
      barDims(f.model, c(), v, part(gen)).map((d) => [
        d.target.kind === 'tableLeg' && d.target.axis,
        d.target.kind === 'tableLeg' && d.target.from,
        d.value,
      ]);
    f.run('cabinet.setTableLeg', { cabinetId: id, partId: part('leg:fr').id, inset: 120, insetSide: 30 });
    expect(dims('plan', 'leg:fr')).toEqual([
      ['x', 'high', 120],
      ['y', 'low', 30],
    ]);
    expect(dims('front', 'leg:fr')).toEqual([['x', 'high', 120]]);
    expect(dims('section', 'leg:fr')).toEqual([['y', 'low', 30]]);
    f.run('cabinet.addTableLeg', { cabinetId: id, x: 1000, y: 70 });
    expect(dims('front', 'leg:a1')).toEqual([
      ['x', 'low', 980],
      ['x', 'high', 980],
    ]);
  });

  it(`${P}: obvodový lub se netáhne, přidaný jen napříč`, () => {
    const { f, id, c, part } = table({ base: 'frame' });
    expect(isMovableBar(c(), part('rail:front'))).toBe(false);
    f.run('cabinet.addTableLeg', { cabinetId: id, kind: 'rail', x: 700, y: 400 });
    const rail = part('rail:a1');
    expect(isMovableBar(c(), rail)).toBe(true);
    expect(dragBar(f.model, c(), rail, { x: 1010, y: 300 }, one)).toMatchObject({
      x: 1000,
      label: expect.stringMatching(/osa/),
    });
    expect(barDims(f.model, c(), 'plan', rail)).toHaveLength(1);
    expect(barRing(f.model, rail)[0]).toEqual({ x: 680, y: 90 });
  });

  it(`${P}: umístění nové nohy – náhled a příkaz dají totéž místo`, () => {
    const { f, id, c, part } = table();
    const o = { free: false, tol: 15, across: true };
    const s = snapNewBar(f.model, c(), 'leg', { x: 1009, y: 62 }, o);
    expect(s).toEqual({
      at: { x: 1000, y: 70 },
      label: 'osa stolu, v řadě s nohou',
    });
    expect(planBar(f.model, c(), 'leg', s.at)).toMatchObject({ key: 'leg:a1' });
    f.run('cabinet.addTableLeg', { cabinetId: id, ...s.at });
    expect(part('leg:a1').path[0]).toMatchObject(s.at);
    expect(snapNewBar(f.model, c(), 'rail', { x: 1009, y: 333 }, o)).toEqual({
      at: { x: 1000, y: 333 },
      label: 'osa stolu',
    });
    expect(planBar(f.model, c(), 'leg', { x: 1005, y: 70 })).toBe('Tady už noha stojí');
  });
});
