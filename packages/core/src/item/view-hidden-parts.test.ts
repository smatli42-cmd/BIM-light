// Pohled na předmět z více těles: skrytý díl nekreslí nic, ani hranu ležící přesně na obrysu bližšího dílu.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

it('STAV-tvary-3d H 8: noha za pláštěm vany nemá v pohledu čáru ani na společné spodní hraně', () => {
  const f = fixture();
  const rect = { roundRect: [1000, 500, 20] };
  const part = (id: string, shape: object, at: object) => ({ id, name: id, role: 'body', shape, ...at });
  const legs = part(
    'noha',
    { kind: 'cylinder', axis: 'z' },
    { x: 300, y: 200, z: 0, dx: 40, dy: 40, dz: 60 },
  );
  const body = part(
    'plášť',
    {
      ...{ kind: 'loft', axis: 'z', shell: { wall: 5, open: 'base' } },
      sections: [
        { at: 0, contour: rect },
        { at: 400, contour: rect },
      ],
    },
    { x: 500, y: 250, z: 0 },
  );
  const lines = (parts: object[]) => {
    const [template] = f.run('itemTemplate.create', {
      definition: {
        ...{ name: 'Vana', markPrefix: 'V', params: [], roles: [{ key: 'body', label: 'Vana' }] },
        parts,
      },
    });
    const [id] = f.run('item.place', { template, storeyId: f.storeyId, point: vec(0, 0) });
    const [sid] = f.run('section.create', {
      ...{ start: vec(-900, -1500), end: vec(900, -1500) },
      ...{ direction: 'left', kind: 'elevation' },
    });
    const all = drawSection(f.model, sid as string).primitives;
    f.run('item.delete', { itemIds: [id] });
    return all.filter((p) => p.source.elementId === id && p.kind !== 'text').length;
  };
  expect(lines([body, legs])).toBe(lines([body]));
});

it('STAV-tvary-3d H 8: vestavěná vana má pod okrajem v pohledu jednu čáru, ne dvě milimetr od sebe', () => {
  const f = fixture();
  const [id] = f.run('item.place', { template: 'bathtub', storeyId: f.storeyId, point: vec(0, 0) });
  const [sid] = f.run('section.create', {
    ...{ start: vec(-1500, -1500), end: vec(1500, -1500) },
    ...{ direction: 'left', kind: 'elevation' },
  });
  const levels = drawSection(f.model, sid as string).primitives.flatMap((p) =>
    p.source.elementId === id && p.kind === 'line'
      ? p.points.slice(1).flatMap((q, i) => {
          const o = p.points[i] ?? q;
          return Math.abs(q.y - o.y) < 0.01 && Math.abs(q.x - o.x) > 20 ? [Math.round(q.y * 10) / 10] : [];
        })
      : [],
  );
  expect([...new Set(levels)].sort((a, b) => a - b)).toEqual([0, 569, 600]);
});
