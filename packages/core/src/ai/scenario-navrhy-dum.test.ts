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

  it('návrhy 12-30 / B2: celý dům se otočí bez výběru a plocha místnosti zůstane', () => {
    const c = start();
    room(c);
    c.ai.call('room.create', { storeyId: c.storeyId, point: { x: 1000, y: 2000 } });
    c.ai.call('building.transform', { angleDeg: 15, center: { x: 0, y: 0 } });
    const [r] = c.ai.call<{ area: number; outline: { x: number; y: number }[] }[]>('room.list', {});
    expect(r?.area).toBe(24);
    expect(r?.outline.some((p) => Math.hypot(p.x - 5795.6, p.y - 1552.9) < 1)).toBe(true);
  });

  it('návrhy 12-30 / A20: volné zábradlí jde do skupiny a kopie na další podlaží ho má', () => {
    const c = start();
    const [upper] = c.ai.call<string[]>('storey.create', {
      name: '3.NP',
      elevation: 6000,
      height: 3000,
    });
    const segments = [
      {
        kind: 'free',
        points: [
          { x: 0, y: 0 },
          { x: 2600, y: 0 },
        ],
      },
    ];
    const [railing] = c.ai.call<string[]>('railing.create', {
      storeyId: c.storeyId,
      segments,
    });
    const [groupId] = c.ai.call<string[]>('group.create', { memberIds: [railing] });
    c.ai.call('group.copyToStoreys', { groupId, storeyIds: [upper] });
    const list = c.ai.call<{ storeyId: string }[]>('railing.list', {});
    expect(list.map((r) => r.storeyId)).toEqual([c.storeyId, upper]);
  });
});
