// Editor sestavy pro AI (A5d akceptační list 8): app.editor { open: 'assembly' } otevře okno sestavy; neznámá
// sestava = chyba. Model ani Zpět se nemění.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { liveEditor } from '../ai/live/live-editor.ts';
import { windowAssembly } from './assembly-editor.ts';
import { Session } from './session.ts';

const N = 'A5d akceptační list 8';
const app = () => new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));

describe(`${N}: AI otevře editor sestavy`, () => {
  it(`${N}: app.editor { open: 'assembly' } otevře okno sestavy; model a Zpět beze změny`, () => {
    const s = app();
    const id = Object.keys(s.model.furnitureAssemblies)[0]!;
    const model = s.model;
    expect(liveEditor(s, { open: 'assembly', assemblyId: id })).toEqual({
      ok: true,
      data: { assemblyId: id },
    });
    expect(windowAssembly(s, s.active)?.id).toBe(id);
    expect(s.model).toBe(model);
    expect(s.editor.history).toEqual([]);
  });

  it(`${N}: neznámá sestava = unknown-assembly`, () => {
    const s = app();
    expect(liveEditor(s, { open: 'assembly', assemblyId: 'nic' }).error?.code).toBe('unknown-assembly');
    expect(windowAssembly(s, s.active)).toBeNull();
  });
});
