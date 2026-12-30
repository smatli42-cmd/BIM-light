// AI scénář bourané ve výkazech (docs/akceptace-po-kontrolach-2026-12-30.md, B1): „udělej výkaz stěn po přestavbě
// a zvlášť výkaz bourání“ – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Table {
  nameNote?: string;
  rows: { kind: string; cells: Record<string, unknown> }[];
}

describe('AI scénář: bourané ve výkazech', () => {
  it('návrhy 12-30 / B1: „udělej výkaz stěn po přestavbě a zvlášť výkaz bourání“', () => {
    const c = start();
    const walls = room(c);
    c.ai.call('wall.setProperties', { wallIds: [must(walls[1])], status: 'demolished' });
    const create = (name: string, more = {}) =>
      must(c.ai.call<string[]>('schedule.create', { source: 'walls', name, ...more })[0]);
    const table = (scheduleId: string) => c.ai.call<Table>('schedule.table', { scheduleId });
    const count = (t: Table) => t.rows.find((r) => r.kind === 'total')?.cells['count'];

    const now = create('Stěny po přestavbě');
    expect(count(table(now))).toBe(3);
    expect(table(now).nameNote).toBeUndefined();
    const gone = create('Bourání', { filter: { statuses: ['demolished'] } });
    expect(count(table(gone))).toBe(1);
    // Všechno dohromady: dotaz sám řekne, že jsou v součtu i bourané.
    c.ai.call('schedule.update', { scheduleId: now, filter: { statuses: [] } });
    expect(count(table(now))).toBe(4);
    expect(table(now).nameNote).toBe('včetně bouraných');
  });
});
