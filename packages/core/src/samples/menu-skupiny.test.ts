// Maketa menu skupiny, varianta A (docs/maketa-menu-skupiny.md): seznam Prvky skupiny a značky spojů desky.
import { describe, expect, it } from 'vitest';
import { assemblyRows, memberRows } from '../group/member-labels.ts';
import { sequentialIds } from '../ids/index.ts';
import { worktopJunctionMarks } from '../worktop/marks.ts';
import { buildSample, findSample } from './index.ts';

const m = () => buildSample(findSample('menu-skupiny')!, sequentialIds());
const pd = (model: ReturnType<typeof m>, mark: string) =>
  Object.values(model.worktops).find((w) => w.mark === mark)!;

describe('maketa-menu-skupiny', () => {
  it('maketa-menu-skupiny 7 (A1): Prvky skupiny – řádek desky PD1 a skříně se šířkou', () => {
    const model = m();
    const g = Object.values(model.groups)[0]!;
    const rows = memberRows(model, g.id);
    expect(rows.find((r) => r.label === 'Pracovní deska PD1')).toBeDefined();
    expect(rows.filter((r) => r.kind === 'cabinet').length).toBeGreaterThanOrEqual(6);
  });

  it('navrh-skupina-sestava S1: poloostrov v ukázce je sestava s deskou PD2 do T a Volnou deskou', () => {
    const model = m();
    const a = Object.values(model.furnitureAssemblies)[0]!;
    expect(a.name).toBe('Poloostrov s odkládací deskou');
    const rows = assemblyRows(model, a.id);
    expect(rows.find((r) => r.label === 'Pracovní deska PD2')?.detail).toBe('do T');
    expect(a.memberIds.length).toBe(7);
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
