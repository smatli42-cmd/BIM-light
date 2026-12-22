import {
  createCoreRegistry,
  createEmptyProject,
  Editor,
  sequentialIds,
  type ProjectArchive,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { flushAutosave, projectState, refreshShapes } from './project.ts';
import type { Session } from './session.ts';

describe('revize kódu 04-2: průběžné ukládání', () => {
  it('revize 04-2: výjimka z rozhraní při jednom uložení nezastaví další průběžná uložení', async () => {
    let saves = 0;
    const archive = {
      save: async () => (saves++, { ok: true, versionId: 'v' }),
    } as unknown as ProjectArchive;
    const first = createEmptyProject(sequentialIds(), 'Test');
    let broken = true;
    const fake = {
      model: { ...first },
      toast: () => undefined,
      changed: () => {
        if (!broken) return;
        broken = false;
        throw new Error('pád posluchače rozhraní');
      },
    };
    const s = fake as unknown as Session;
    // Stav projektu vznikne nad prvním modelem; změna = nový objekt modelu téhož projektu.
    await flushAutosave(s, archive);
    fake.model = { ...first };
    await flushAutosave(s, archive).catch(() => undefined);
    fake.model = { ...first };
    await flushAutosave(s, archive);
    expect(saves).toBe(2);
  });
});

describe('STAV-tvary-3d O / 6: tvary po načtení knihovny odečítání', () => {
  it('STAV-tvary-3d O / 6: přepočet tvarů není krok Zpět a uložený projekt zůstane uložený', () => {
    const newId = sequentialIds();
    const editor = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
    const made = editor.execute('itemTemplate.create', {
      definition: {
        ...{ name: 'Kvádr', markPrefix: 'K', params: [], roles: [{ key: 'body', label: 'Těleso' }] },
        parts: [
          { id: 'a', name: 'A', role: 'body', shape: { kind: 'box' }, x: 0, y: 0, z: 0, dx: 9, dy: 9, dz: 9 },
        ],
      },
    });
    expect(made.ok).toBe(true);
    const s = {
      editor,
      changed: () => undefined,
      get model() {
        return editor.model;
      },
    } as unknown as Session;
    const st = projectState(s);
    st.saved = editor.model;
    const before = Object.values(editor.model.itemTemplates)[0];
    refreshShapes(s);
    const after = Object.values(editor.model.itemTemplates)[0];
    expect(after).toEqual(before);
    expect(after).not.toBe(before);
    expect(projectState(s).saved).toBe(editor.model);
    editor.undo();
    expect(Object.keys(editor.model.itemTemplates)).toHaveLength(0);
  });
});
