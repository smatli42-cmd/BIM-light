// Výkazy a skupiny (skupiny-rozbor 17): sloupec „Skupina“ u prvků a výkaz typů skupin.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import { computeSchedule } from './compute.ts';

describe('skupiny-rozbor 17: výkazy se skupinami', () => {
  it('rozbor 17: výkaz Skupiny – typ, instance, prvky (bez vyloučených); stěny mají sloupec Skupina', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    const b = f.line({ x: 0, y: 2000 }, { x: 3000, y: 2000 });
    const [g] = f.run('group.create', { memberIds: [a, b], name: 'Byt A' });
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 6000 } });
    const second = f.model.groups[g2 as Id]!.memberIds[1] as Id;
    f.run('group.exclude', { groupId: g2, memberIds: [second] });
    const [sid] = f.run('schedule.create', { name: 'Skupiny', source: 'groups' });
    const def = f.model.schedules[sid as Id]!;
    const t = computeSchedule(f.model, {
      ...def,
      fields: ['name', 'instances', 'members', 'total'],
      groupBy: [],
      itemize: true,
    });
    const row = t.rows.find((r) => r.kind === 'item')!;
    expect(row.cells).toMatchObject({ name: 'Byt A', instances: 2, members: 2, total: 3 });
    const [ws] = f.run('schedule.create', { name: 'Stěny', source: 'walls' });
    const wdef = f.model.schedules[ws as Id]!;
    const wt = computeSchedule(f.model, { ...wdef, fields: ['group', 'length'], groupBy: [], itemize: true });
    const names = wt.rows.filter((r) => r.kind === 'item').map((r) => r.cells['group']);
    expect(names.filter((n) => n === 'Byt A')).toHaveLength(3);
  });
});
