// Editor sestavy pro AI (A5d akceptační list 8): app.editor { open: 'assembly' } otevře okno sestavy; neznámá
// sestava = chyba. Model ani Zpět se nemění.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { liveEditor } from '../ai/live/live-editor.ts';
import { tabGroups } from '../ui/layout/tab-groups.ts';
import { tabLabel } from '../ui/layout/WindowTabs.tsx';
import { openAssemblyEditor, openAssemblyPiece, windowAssembly } from './assembly-editor.ts';
import { Session } from './session.ts';
import { activate, setLayout } from './windows.ts';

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

describe('fronta-nalezu-2 A5d-1', () => {
  it('fronta-nalezu-2 A5d-1: stejná sestava ve dvou oknech – záložka každého okna píše svůj otevřený kus', () => {
    const s = app();
    const a = Object.values(s.model.furnitureAssemblies)[0]!;
    openAssemblyEditor(s, a.id);
    setLayout(s, 2);
    activate(s, 1);
    openAssemblyEditor(s, a.id);
    openAssemblyPiece(s, a.memberIds[0]!);
    const labels = tabGroups(s).map((g) => tabLabel(s, g.current, g.index));
    expect(labels[0]).toBe(`Nábytková sestava ${a.mark}`);
    expect(labels[1]).toContain(` › ${s.model.cabinets[a.memberIds[0]!]!.mark}`);
  });
});
