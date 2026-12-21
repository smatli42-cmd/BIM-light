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
});
