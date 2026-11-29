// AI scénář volby napojení stěn (hlášení uživatele 2026-11-29): jen JSON voláními nástrojů – stejný výsledek
// jako info box stěny › Napojení a klik na značku napojení. Plus pozednice u štítu (beam.onWall s přesahem).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface JoinRow {
  wallId: string;
  start: { join: string; style: string; otherWallId: string | null; allowed: string[] };
  end: { join: string; style: string; otherWallId: string | null; allowed: string[] };
}

describe('AI scénář: napojení konců stěn', () => {
  it('hlášení uživatele 2026-11-29 / napojení stěn: dotaz, Pokos, Průběžně, Bez napojení, zpět Automaticky', () => {
    const c = start();
    const walls = room(c);
    const rows = () => c.ai.call<JoinRow[]>('wall.joinStyles', { wallIds: walls });
    const first = must(rows()[0]);
    expect(first.start).toMatchObject({ join: 'corner', style: 'auto' });
    expect(first.start.allowed).toContain('through');
    const other = must(first.start.otherWallId);
    c.ai.call('wall.setJoinStyle', { wallId: first.wallId, end: 'start', style: 'miter' });
    expect(must(rows().find((r) => r.wallId === other)).end.style).toBe('miter');
    c.ai.call('wall.setJoinStyle', { wallId: first.wallId, end: 'start', style: 'through' });
    expect(must(rows().find((r) => r.wallId === other)).end.style).toBe('butt');
    c.ai.call('wall.setJoinStyle', { wallId: first.wallId, end: 'start', style: 'none' });
    expect(must(rows()[0]).start).toMatchObject({ join: 'free', style: 'none' });
    c.ai.call('wall.setJoinStyle', { wallId: first.wallId, end: 'start', style: 'auto' });
    expect(must(rows()[0]).start).toMatchObject({ join: 'corner', style: 'auto' });
  });

  it('hlášení uživatele 2026-11-29 / napojení stěn: pozednice končí o vnitřní líc vyššího štítu', () => {
    const c = start();
    const walls = room(c);
    const [w0, w1] = [must(walls[0]), must(walls[1])];
    const h = (value: number) => ({ baseOffset: 0, top: { kind: 'height', value } });
    c.ai.call('wall.setHeight', { wallIds: walls, height: h(3000) });
    c.ai.call('beam.onWall', { wallIds: [w1], align: 'center', overhang: 50 });
    type B = { role: string; start: { x: number }; end: { x: number } };
    const minX = () => {
      const p = must(c.ai.call<B[]>('beam.list').find((b) => b.role === 'wallplate'));
      return Math.min(p.start.x, p.end.x);
    };
    const corner = minX();
    // Štít (stěna 0 vlevo) zvýšený nad pozednici: pozednice skončí o jeho vnitřní líc + přesah 50 do zdi.
    c.ai.call('wall.setHeight', { wallIds: [w0], height: h(6000) });
    expect(minX() - corner).toBeCloseTo(300 - 50, 0);
  });
});
