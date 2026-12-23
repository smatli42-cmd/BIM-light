// Obrys zadaný příkazem (RD-47): oblouk přes 350° je omyl. Poloměr stovek metrů rozpadl desku na tisíce kusů
// a řez i 3D se počítaly celé minuty.
import { expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { contourIn } from './shared.ts';

const square = [vec(0, 0), vec(3200, 0), vec(3200, 600), vec(0, 600)];

it('revize 2026-12-24 / RD-47: deska s obloukem přes 350° se odmítne a model zůstane', () => {
  const f = fixture();
  const before = f.model;
  const r = f.editor.execute('cabinet.createTop', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    elevation: 0,
    contour: { points: square, bulges: [2800, 0, 0, 0] },
  });
  expect(r.ok ? 'prošlo' : r.error.message).toContain('nejvýš 350°');
  expect(f.model).toBe(before);
});

it('revize 2026-12-24 / RD-47: mez platí i pro otvor obrysu, půlkruh a kruh ze dvou oblouků projdou', () => {
  expect(() => contourIn({ points: square, holes: [{ points: square, bulges: [0, -50, 0, 0] }] })).toThrow(
    '350°',
  );
  expect(contourIn({ points: square, bulges: [0.2, 1, 0, 0] }).bulges).toEqual([0.2, 1, 0, 0]);
  expect(contourIn({ points: [vec(0, 0), vec(500, 0)], bulges: [1, 1] }).bulges).toEqual([1, 1]);
});
