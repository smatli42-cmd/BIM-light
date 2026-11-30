import { describe, expect, it } from 'vitest';
import { CUT_LIST_SCHEDULE, projectV57toV58, TIMBER_SECTIONS_SCHEDULE } from './cut-list.ts';

describe('základ 9 / migrace 57 → 58: Kusovník krovu a Řezivo po průřezech', () => {
  it('základ 9 / migrace 57 → 58: projekt bez kusovníku ho dostane, vlastní úprava zůstane', () => {
    const own = { ...CUT_LIST_SCHEDULE, name: 'Můj kusovník' };
    const a = projectV57toV58({ schedules: {} }) as { schedules: Record<string, unknown> };
    expect(Object.keys(a.schedules)).toEqual([CUT_LIST_SCHEDULE.id, TIMBER_SECTIONS_SCHEDULE.id]);
    const b = projectV57toV58({ schedules: { [own.id]: own } }) as {
      schedules: Record<string, { name: string }>;
    };
    expect(b.schedules[own.id]?.name).toBe('Můj kusovník');
  });
});
