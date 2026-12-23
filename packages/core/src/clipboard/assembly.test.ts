// Revize 2026-12-24 (RD-39): nábytková sestava v kopii do jiného projektu – stejně jako kopie v projektu
// (Rozhodl Code A5-1): celá sestava vznikne znovu, společný díl bez své sestavy je samostatný atyp.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { ClipPackage } from './types.ts';

const source = buildSample(
  SAMPLES.find((s) => s.key === 'spolecne-dily')!,
  sequentialIds(),
);
const [kitchen] = Object.values(source.furnitureAssemblies);
const shared = Object.values(source.cabinets).filter((c) => c.shared?.assemblyId === kitchen!.id);

function paste(ids: readonly Id[]): Model {
  const from = new Editor(source, { registry: createCoreRegistry(), newId: sequentialIds(5) });
  const pack = from.query('clipboard.pack', { ids });
  if (!pack.ok) throw new Error(pack.error.message);
  const f = fixture();
  f.run('clipboard.paste', {
    package: pack.data as ClipPackage,
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
  });
  return f.model;
}

describe('revize 2026-12-24 RD-39: sestava nábytku do jiného projektu', () => {
  it('RD-39: sestava se společnými díly se vloží celá a díly patří kopii', () => {
    const after = paste([...kitchen!.memberIds, ...shared.map((c) => c.id)]);
    const [copy, ...rest] = Object.values(after.furnitureAssemblies);
    expect(rest).toEqual([]);
    expect(copy?.name).toBe(kitchen!.name);
    expect(copy?.memberIds).toHaveLength(kitchen!.memberIds.length);
    expect(copy?.memberIds.every((id) => after.cabinets[id])).toBe(true);
    const parts = Object.values(after.cabinets).filter((c) => c.shared);
    expect(parts.map((c) => c.shared?.assemblyId)).toEqual(shared.map(() => copy?.id));
    expect(after.storeys[copy!.storeyId]).toBeDefined();
    expect(checkIntegrity(after, { errorsOnly: true })).toEqual([]);
  });

  it('RD-39: společný díl nebo část sestavy se vloží jako samostatné atypy', () => {
    const after = paste([kitchen!.memberIds[0]!, shared[0]!.id]);
    expect(Object.values(after.furnitureAssemblies)).toEqual([]);
    const made = Object.values(after.cabinets);
    expect(made).toHaveLength(2);
    expect(made.some((c) => c.shared)).toBe(false);
    expect(checkIntegrity(after, { errorsOnly: true })).toEqual([]);
  });
});
