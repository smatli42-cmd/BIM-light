// AI scénář: návrhy z 30. 12. 2026, balíček 4 (dům, krov, panely) – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

describe('AI scénář: návrhy 12-30, balíček 4', () => {
  it('návrhy 12-30 / A15: místnosti podlaží dostanou čísla v řadě a výpis je ukáže', () => {
    const c = start();
    room(c);
    c.ai.call('room.create', { storeyId: c.storeyId, point: { x: 1000, y: 2000 }, number: '1.07' });
    c.ai.call('room.renumber', { storeyId: c.storeyId, start: '101' });
    const rows = c.ai.call<{ number: string }[]>('room.list', { storeyId: c.storeyId });
    expect(rows.map((r) => r.number)).toEqual(['101']);
  });
});
