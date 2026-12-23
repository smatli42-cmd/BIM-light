// Akceptační list „3D pohled na výkrese“ 10: model ve vedlejším vlákně po rozdílech.
import { createEmptyProject, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { applyDelta, modelDelta } from './model-delta.ts';

describe('3D pohled na výkrese 10: rozdíl modelu pro vedlejší vlákno', () => {
  it('po změně jednoho záznamu dojde jen on a ostatní zůstanou tytéž objekty', () => {
    const a = createEmptyProject(sequentialIds(), 'Dům');
    const far = applyDelta(null, structuredClone(modelDelta(null, a)));
    expect(far).toEqual(a);
    const [first, second] = Object.keys(a.materials) as [string, string];
    const { [second]: _gone, ...materials } = a.materials;
    const changed = { ...a.materials[first], name: 'Jiný' } as (typeof a.materials)[string];
    const b = { ...a, materials: { ...materials, [first]: changed } };
    const delta = modelDelta(a, b);
    expect(delta).toEqual([{ key: 'materials', set: { [first]: changed }, gone: [second] }]);
    const next = applyDelta(far, structuredClone(delta));
    expect(next).toEqual(b);
    expect(next.elements).toBe(far.elements);
    const third = Object.keys(a.materials)[2] as string;
    expect(next.materials[third]).toBe(far.materials[third]);
  });
});

describe('revize 2026-12-24 / RD-23: rozdíl modelu pro vedlejší vlákno', () => {
  it('RD-23: smazaná část modelu (terén) zmizí i na druhé straně', () => {
    const a = { ...createEmptyProject(sequentialIds(), 'Dům'), site: { name: 'terén' } };
    const { site: _gone, ...rest } = a;
    const b = rest as unknown as Parameters<typeof modelDelta>[1];
    const old = a as unknown as typeof b;
    const far = applyDelta(null, structuredClone(modelDelta(null, old)));
    const next = applyDelta(far, structuredClone(modelDelta(old, b)));
    expect('site' in next).toBe(false);
    expect(next).toEqual(b);
  });
});
