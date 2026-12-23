// Nález revize 2026-12-24 u dělení ploch (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

describe('RV-48', () => {
  const grid = (dx: number, surface: string) => {
    const f = fixture();
    const p = [vec(dx, 0), vec(dx, 3000), vec(dx + 4000, 3000), vec(dx + 4000, 0)];
    p.forEach((q, i) => f.line(q, p[(i + 1) % 4]!));
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(dx + 2000, 1500) });
    const r = f.editor.execute('covering.divideGrid', { roomId, surface, zone: 0, cols: 2, rows: 2 });
    return r.ok ? r.created.filter((id) => id.startsWith('p')).length : r.error.message;
  };

  it('revize 12-24 RV-48: mřížka 2 × 2 na podlaze a stropu dá čtyři díly i v místnosti mimo počátek souřadnic', () => {
    expect.soft(grid(0, 'floor')).toBe(4);
    expect.soft(grid(10000, 'floor')).toBe(4);
    expect.soft(grid(0, 'ceiling')).toBe(4);
    expect.soft(grid(10000, 'ceiling')).toBe(4);
  });
});
