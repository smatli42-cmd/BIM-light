import { describe, expect, it } from 'vitest';
import { allBeams } from '../beam/queries.ts';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';

const H = 'hlášení uživatele 2026-11-29 / napojení stěn';
const height = (f: Fixture, value: number) => ({
  baseStoreyId: f.storeyId,
  baseOffset: 0,
  top: { kind: 'height', value },
});

/** Okapová zeď A (3000) z (5000,0) do (0,0), tloušťka y < 0; štít B (6000) svisle, tloušťka x < 0. */
function scene(gableHeight = 6000, style?: string) {
  const f = fixture();
  const t = f.type('Obvodová zateplená 465');
  const a = f.line(vec(5000, 0), vec(0, 0), { typeId: t, height: height(f, 3000) });
  const b = f.line(vec(0, 0), vec(0, 5000), {
    typeId: t,
    height: height(f, gableHeight),
    connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
  });
  if (style) f.run('wall.setJoinStyle', { wallId: a, end: 'end', style });
  return { f, a, b };
}

const plate = (f: Fixture) => allBeams(f.model).find((x) => x.role === 'wallplate');

describe(`${H}: konec pozednice u štítu`, () => {
  for (const style of [undefined, 'miter', 'butt', 'through'])
    it(`${H}: pozednice končí na vnitřním líci štítu (styl rohu ${style ?? 'auto'})`, () => {
      const { f, a } = scene(6000, style);
      f.run('beam.onWall', { wallIds: [a], align: 'center' });
      const p = plate(f);
      // Konec u štítu (x = 0 je vnitřní líc štítu), druhý konec volný na konci zdi.
      expect(Math.min(p?.start.x ?? 0, p?.end.x ?? 0)).toBeCloseTo(0, 0);
      expect(Math.max(p?.start.x ?? 0, p?.end.x ?? 0)).toBeGreaterThan(4900);
    });

  it(`${H}: přesah do štítu prodlouží konec za líc`, () => {
    const { f, a } = scene();
    f.run('beam.onWall', { wallIds: [a], align: 'center', overhang: 120 });
    const p = plate(f);
    expect(Math.min(p?.start.x ?? 0, p?.end.x ?? 0)).toBeCloseTo(-120, 0);
  });

  it(`${H}: štít stejně vysoký jako okapová zeď – pozednice jde do rohu jako dřív`, () => {
    const { f, a } = scene(3000);
    f.run('beam.onWall', { wallIds: [a], align: 'center' });
    const p = plate(f);
    expect(Math.min(p?.start.x ?? 0, p?.end.x ?? 0)).toBeLessThan(-300);
  });

  it(`${H}: zvýšení štítu pozednici zkrátí (sleduje model), Undo vrátí`, () => {
    const { f, a, b } = scene(3000);
    f.run('beam.onWall', { wallIds: [a], align: 'center' });
    f.run('wall.setHeight', {
      wallIds: [b],
      height: { baseOffset: 0, top: { kind: 'height', value: 6000 } },
    });
    expect(Math.min(plate(f)?.start.x ?? 0, plate(f)?.end.x ?? 0)).toBeCloseTo(0, 0);
    f.editor.undo();
    expect(Math.min(plate(f)?.start.x ?? 0, plate(f)?.end.x ?? 0)).toBeLessThan(-300);
  });
});
