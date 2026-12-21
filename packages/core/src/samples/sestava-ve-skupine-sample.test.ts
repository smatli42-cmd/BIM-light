// navrh-skupina-sestava 3.5, 3.9 (S2): ukázka sestava-ve-skupine.
import { describe, expect, it } from 'vitest';
import { wholeKind } from '../furniture-assembly/whole-kind.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const m = () => buildSample(findSample('sestava-ve-skupine')!, sequentialIds());

describe('navrh-skupina-sestava – ukázka sestava-ve-skupine', () => {
  it('navrh-skupina-sestava 3.5: obě kuchyňky mají každá svou sestavu (jiné id i označení) jako člena', () => {
    const model = m();
    const groups = Object.values(model.groups);
    expect(groups).toHaveLength(2);
    const marks = groups.flatMap((g) =>
      g.memberIds.flatMap((id) => model.furnitureAssemblies[id]?.mark ?? []),
    );
    expect(marks).toHaveLength(2);
    expect(new Set(marks).size).toBe(2);
  });

  it('navrh-skupina-sestava 3.9: deska PD3 leží přes dvě sestavy – výběr jejích skříněk je sloučení', () => {
    const model = m();
    const w = Object.values(model.worktops).find((x) => x.mark === 'PD3')!;
    const [a, b] = ['Levá', 'Pravá'].map(
      (n) => Object.values(model.furnitureAssemblies).find((x) => x.name === n)!.mark,
    );
    expect(wholeKind(model, w.cabinetIds).reason).toBe(`Sloučí sestavy ${a}, ${b} do ${a}`);
  });
});
