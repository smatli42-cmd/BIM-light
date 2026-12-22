// navrh-skupina-sestava 3.5, 3.9 (S2): ukázka sestava-ve-skupine.
import { describe, expect, it } from 'vitest';
import { assemblyOfMember } from '../furniture-assembly/members.ts';
import { wholeKind } from '../furniture-assembly/whole-kind.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const m = () => buildSample(findSample('sestava-ve-skupine')!, sequentialIds());

describe('navrh-skupina-sestava – ukázka sestava-ve-skupine', () => {
  it('navrh-skupina-sestava 3.5: obě kuchyňky mají každá svou sestavu (jiné id, stejné označení – sestavy jsou stejné) jako člena', () => {
    const model = m();
    const groups = Object.values(model.groups);
    expect(groups).toHaveLength(2);
    const own = groups.flatMap((g) => g.memberIds.flatMap((id) => model.furnitureAssemblies[id] ?? []));
    expect(new Set(own.map((a) => a.id)).size).toBe(2);
    expect(new Set(own.map((a) => a.mark)).size).toBe(1);
  });

  it('navrh-skupina-sestava 3.6 (pokyn 2026-12-21): každá pracovní deska patří jedné sestavě', () => {
    const model = m();
    const desks = Object.values(model.worktops);
    expect(desks).toHaveLength(4);
    for (const w of desks) {
      const owners = new Set(w.cabinetIds.map((id) => assemblyOfMember(model, id)?.id));
      expect([...owners].every(Boolean) && owners.size === 1).toBe(true);
    }
  });

  it('navrh-skupina-sestava 3.1: dvě sestavy vpravo › Seskupit = skupina, čtyři volné skříně = sestava', () => {
    const model = m();
    const ids = ['Levá', 'Pravá'].map(
      (n) => Object.values(model.furnitureAssemblies).find((x) => x.name === n)!.id,
    );
    expect(wholeKind(model, ids).kind).toBe('group');
    const loose = Object.values(model.cabinets).filter((c) => !assemblyOfMember(model, c.id));
    expect(loose).toHaveLength(4);
    expect(
      wholeKind(
        model,
        loose.slice(0, 2).map((c) => c.id),
      ).kind,
    ).toBe('assembly');
  });
});
