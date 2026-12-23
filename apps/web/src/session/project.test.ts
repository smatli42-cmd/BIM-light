import {
  createCoreRegistry,
  createEmptyProject,
  Editor,
  sequentialIds,
  type ProjectArchive,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { flushAutosave, isDirty, markSaved, projectState, refreshShapes } from './project.ts';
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

describe('revize 2026-12-24 / RD-3, RD-4: změna během ukládání', () => {
  /** Sezení nad editorem a úložiště, které zapisuje, až se mu řekne. */
  function setup() {
    const newId = sequentialIds();
    const editor = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
    const stored: { model: unknown; dirty: boolean }[] = [];
    let wait: Promise<void> = Promise.resolve();
    const archive = {
      save: async (v: { model: unknown; dirty: boolean }) => {
        await wait;
        stored.push({ model: v.model, dirty: v.dirty });
        return { ok: true, versionId: 'v' };
      },
    } as unknown as ProjectArchive;
    const s = {
      editor,
      toast: () => undefined,
      changed: () => undefined,
      get model() {
        return editor.model;
      },
    } as unknown as Session;
    projectState(s);
    const add = (name: string) =>
      expect(editor.execute('storey.create', { name, elevation: 90000, height: 3000 }).ok).toBe(true);
    const block = () => {
      let go: () => void = () => undefined;
      wait = new Promise((r) => (go = r));
      return () => go();
    };
    return { s, editor, archive, stored, add, block };
  }

  it('RD-3: změna z doby, kdy se ukládal soubor, zůstane neuložená a uloží se do prohlížeče', async () => {
    const { s, editor, archive, stored, add } = setup();
    add('A');
    const written = editor.model;
    // Průběžné uložení novějšího modelu doběhne dřív než ruční verze staršího.
    add('B');
    await flushAutosave(s, archive);
    markSaved(s, { name: 'dům.bim', writable: true }, written);
    expect(projectState(s).fileName).toBe('dům.bim');
    expect(isDirty(s)).toBe(true);
    await flushAutosave(s, archive);
    expect(stored.at(-1)).toEqual({ model: editor.model, dirty: true });
    editor.undo();
    expect(isDirty(s)).toBe(false);
  });

  it('RD-4: Zpět během průběžného ukládání – v prohlížeči nakonec leží platný stav', async () => {
    const { s, editor, archive, stored, add, block } = setup();
    const start = editor.model;
    const go = block();
    add('A');
    const saving = flushAutosave(s, archive);
    editor.undo();
    go();
    await saving;
    await projectState(s).pending;
    expect(editor.model).toBe(start);
    expect(stored.at(-1)?.model).toBe(start);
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
