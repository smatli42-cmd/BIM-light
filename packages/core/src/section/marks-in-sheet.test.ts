// Zkušební stavby 5-18: řez vedený jen částí místnosti kreslil čárkovaně i nábytek za koncem čáry řezu.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

const scene = (from: number, to: number) => {
  const f = fixture();
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 1500,
    depth: 280,
    shelves: 2,
    doors: 2,
  });
  const [sid] = f.run('section.create', {
    start: vec(from, -1000),
    end: vec(to, -1000),
    direction: 'left',
    kind: 'section',
  });
  return drawSection(f.model, sid as string).primitives.filter((p) =>
    /^(skrytý dílec|otevírání)/.test(p.source.role),
  );
};

it('zkušební stavby 5-18: skříň vedle čáry řezu nemá skryté hrany ani otevírání', () => {
  expect(scene(-500, 1500).length).toBeGreaterThan(3);
  expect(scene(1500, 3000)).toEqual([]);
});

it('zkušební stavby 5-18: skříň zasahující do řezu má značky jen po konec čáry řezu', () => {
  const xs = scene(400, 3000).flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
  expect(xs.length).toBeGreaterThan(4);
  expect(Math.min(...xs)).toBeGreaterThan(-0.01);
});
