// Editor sestavy pro AI (A5d akceptační list 8): app.editor { open: 'assembly' } otevře okno sestavy jen se
// zapnutým přepínačem editor-sestavy; neznámá sestava = chyba. Model ani Zpět se nemění.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { liveEditor } from '../ai/live/live-editor.ts';
import { windowAssembly } from './assembly-editor.ts';
import { Session } from './session.ts';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../flags.ts', async (orig) => ({
  ...(await orig<typeof import('../flags.ts')>()),
  flag: (name: string) => name === 'editor-sestavy' && on.value,
}));

const N = 'A5d akceptační list 8';
const app = () => new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));

describe(`${N}: AI otevře editor sestavy`, () => {
  it(`${N}: app.editor { open: 'assembly' } otevře okno sestavy; model a Zpět beze změny`, () => {
    on.value = true;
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

  it(`${N}: neznámá sestava = unknown-assembly; vypnutý přepínač = flag-off`, () => {
    on.value = true;
    const s = app();
    expect(liveEditor(s, { open: 'assembly', assemblyId: 'nic' }).error?.code).toBe('unknown-assembly');
    on.value = false;
    const id = Object.keys(s.model.furnitureAssemblies)[0]!;
    expect(liveEditor(s, { open: 'assembly', assemblyId: id }).error?.code).toBe('flag-off');
    expect(windowAssembly(s, s.active)).toBeNull();
  });
});
