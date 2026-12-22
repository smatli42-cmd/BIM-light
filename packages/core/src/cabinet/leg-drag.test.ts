// Tahy nožek a soklové lišty v editoru (navrh-nozky 3.7, akceptační list 7).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { legAt, legDims, legDrag, plinthRail, plinthRailAt, setbackDrag } from './leg-drag.ts';
import { legsAt, legFindings } from './legs.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-nozky 3.7';

function cab(width = 600, angle = 0) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width, height: 720, depth: 560, plinth: 100, doors: 1, plinthStyle: 'legs', angle },
  });
  return { f, id: id as string, c: () => f.model.cabinets?.[id as string] as Cabinet };
}

describe('tah nožek a lišty', () => {
  it(`${P}: tah nožky mění odsazení souměrně pro všechny a přichytí se k pravidlu; Alt = po 1 mm`, () => {
    const { f, id, c } = cab();
    expect(legAt(f.model, c(), 'plan', { x: 52, y: 90 }, 3)).toBe('leg:1');
    const d = legDrag(f.model, c(), 'leg:2', { x: 520, y: 87 }, false, 5)!;
    expect(d.legs).toEqual({ side: 80, front: 70 });
    f.run('cabinet.setCorpus', { cabinetId: id, legs: d.legs });
    expect([...new Set(legsAt(c())!.points.map((q) => q.x))]).toEqual([80, 520]);
    expect(legDrag(f.model, c(), 'leg:1', { x: 47 }, false, 5)!.legs.side).toBe(50);
    expect(legDrag(f.model, c(), 'leg:1', { x: 47.2 }, true, 5)!.legs.side).toBe(47);
    expect(legDrag(f.model, c(), 'leg:3', { y: 480 }, false, 5)!.legs).toEqual({ rear: 80 });
  });

  it(`${P}: prostřední nožka (šířka 900) odsazení od boku nemá`, () => {
    const { f, c } = cab(900);
    expect(legDrag(f.model, c(), 'leg:2', { x: 480, y: 98 }, false, 5)!.legs).toEqual({ front: 80 });
  });

  it('navrh-nozky 4 / 7: nožka dotažená před lištu → varování s opravou', () => {
    const { f, id, c } = cab();
    f.run('cabinet.setCorpus', {
      cabinetId: id,
      legs: legDrag(f.model, c(), 'leg:1', { y: 50 }, false, 5)!.legs,
    });
    const [bad] = legFindings(c());
    expect(bad?.code).toBe('leg-before-plinth');
    f.run(bad!.fix!.command, bad!.fix!.params);
    expect(legFindings(c())).toEqual([]);
  });

  it(`${P}: tah lišty = zapuštění za lícem čel, přichycení k 50 a k líci korpusu, meze 0–150`, () => {
    const { c } = cab();
    expect(plinthRailAt(c(), 'section', { x: 58, y: 50 }, 2)).toBe(true);
    expect(plinthRailAt(c(), 'front', { x: 58, y: 50 }, 2)).toBe(false);
    expect(setbackDrag(c(), 48, false, 5).setback).toBe(50);
    expect(setbackDrag(c(), 19.5, false, 5).setback).toBe(18);
    expect(setbackDrag(c(), 400, false, 5).setback).toBe(150);
    expect(setbackDrag(c(), 63.2, true, 5).setback).toBe(63);
  });

  it(`${P}: dočasné kóty – osa nožky od boku a od čela, zapuštění lišty od líce čel, i u natočené skříně`, () => {
    for (const angle of [0, 90]) {
      const { f, c } = cab(600, angle);
      const of = (view: 'front' | 'section' | 'plan', id: string) =>
        legDims(f.model, c(), view, id).map((d) => [d.target.kind === 'legs' && d.target.key, d.value]);
      expect(of('plan', 'leg:1')).toEqual([
        ['side', 50],
        ['front', 70],
      ]);
      expect(of('front', 'leg:2')).toEqual([['side', 50]]);
      expect(of('section', 'leg:3')).toEqual([['rear', 50]]);
      expect(of('section', plinthRail(c())!.id)).toEqual([['setback', 50]]);
      expect(of('front', plinthRail(c())!.id)).toEqual([]);
    }
  });
});
