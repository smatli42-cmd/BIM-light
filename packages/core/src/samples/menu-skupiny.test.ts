// Maketa menu skupiny, varianta A (docs/maketa-menu-skupiny.md): seznam Prvky skupiny a značky spojů desky.
import { describe, expect, it } from 'vitest';
import { memberRows } from '../group/member-labels.ts';
import { sequentialIds } from '../ids/index.ts';
import { worktopJunctionMarks } from '../worktop/marks.ts';
import { buildSample, findSample } from './index.ts';

const m = () => buildSample(findSample('menu-skupiny')!, sequentialIds());
const pd = (model: ReturnType<typeof m>, mark: string) =>
  Object.values(model.worktops).find((w) => w.mark === mark)!;

describe('maketa-menu-skupiny', () => {
  it('maketa-menu-skupiny 7 (A1): Prvky skupiny – řádek „Pracovní deska PD2 · do T“ a skříně se šířkou', () => {
    const model = m();
    const g = Object.values(model.groups)[0]!;
    const rows = memberRows(model, g.id);
    expect(rows.find((r) => r.label === 'Pracovní deska PD2')?.detail).toBe('do T');
    expect(rows.filter((r) => r.kind === 'cabinet').length).toBeGreaterThanOrEqual(6);
  });

  it('maketa-menu-skupiny 7 (DeskaSpoj): roh do L má jednu značku s druhým koncem, T jednu bez něj', () => {
    const model = m();
    const l = worktopJunctionMarks(model, pd(model, 'PD1'));
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ index: 1, shape: 'L', kind: 'miter' });
    expect(l[0]!.other).not.toBeNull();
    const t = worktopJunctionMarks(model, pd(model, 'PD2'));
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ shape: 'T', kind: 'butt', other: null });
  });
});
