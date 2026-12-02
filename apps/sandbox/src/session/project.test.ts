import { createEmptyProject, sequentialIds, type ProjectArchive } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { flushAutosave } from './project.ts';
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
