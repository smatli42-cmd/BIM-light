// Seznam „Prvky skupiny“ (maketa menu skupiny A1): zeď se ukáže názvem typu stěny, ne jen jako „Prvek“.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { memberRow } from './member-labels.ts';

describe('maketa-menu-skupiny A1: řádky Prvky skupiny', () => {
  it('maketa-menu-skupiny A1: zeď v seznamu nese druh a název typu stěny (ne jen „Prvek“)', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(3000, 0));
    const row = memberRow(f.model, wall)!;
    expect(row.label).toBe('Stěna Zdivo 300');
    expect(row.detail).toBe('');
  });

  it('maketa-menu-skupiny A1: prvek bez označení se ukáže svým názvem (místnost)', () => {
    const f = fixture();
    const c = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)] as const;
    c.forEach((p, i) => f.line(p, c[(i + 1) % 4] ?? p));
    const [room = ''] = f.run('room.create', {
      storeyId: f.storeyId,
      point: vec(2000, 1500),
      name: 'Ložnice',
    });
    expect(memberRow(f.model, room)?.label).toContain('Ložnice');
  });
});
