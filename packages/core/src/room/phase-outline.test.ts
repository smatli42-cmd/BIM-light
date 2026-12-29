// Obrys místnosti při přestavbě (zkušební stavby 2026-12-29, nález 2-8): příčka, která ve stavu místnosti nestojí,
// nesmí nechat výřez v omítce stávající stěny – kresba ho nemá, obvod místnosti vycházel o 20 mm větší.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { roomGeometry } from './geometry.ts';

describe('zkušební stavby 2-8: obrys místnosti podle stavu', () => {
  it('nová ani bouraná příčka nezmění obrys v tom stavu, kde nestojí', () => {
    const f = fixture();
    const base = { storeyId: f.storeyId, typeId: f.type('Příčka 150') };
    f.run('wall.rectangle', { ...base, a: vec(0, 0), b: vec(6000, 5000), status: 'existing' });
    const inner = (y: number, status: string) =>
      f.run('wall.create', {
        ...base,
        autoConnect: true,
        typeId: f.type('Příčka 100'),
        status,
        path: { kind: 'line', start: vec(0, y), end: vec(6000, y) },
      });
    const room = (y: number, status: string) => {
      const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(3000, y), status });
      const g = roomGeometry(f.model, f.model.rooms[id]!);
      return { corners: g.outline.length, perimeter: Math.round(g.perimeter), area: Math.round(g.area) };
    };
    const before = room(1000, 'existing');
    expect(before.corners).toBe(4);
    inner(2000, 'new');
    expect(room(1000, 'existing')).toEqual(before);
    inner(3500, 'demolished');
    expect(room(4000, 'new').corners).toBe(4);
  });
});
