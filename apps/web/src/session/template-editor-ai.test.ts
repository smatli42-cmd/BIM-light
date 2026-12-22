// Editor vlastní šablony pro AI (PS6): app.editor { open: 'itemTemplate' } otevře okno šablony jako editor skříně;
// neznámá šablona a vypnutý přepínač = chyba. Model ani Zpět se nemění.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

const N = 'navrh-p2b-sablony PS6 / AI';

/** Program otevřený s adresou `search` (přepínače se čtou při startu stránky). */
async function app(search: string) {
  vi.resetModules();
  vi.stubGlobal('location', { search });
  const [{ Session }, { liveEditor }, { windowTemplate }] = await Promise.all([
    import('./session.ts'),
    import('../ai/live/live-editor.ts'),
    import('./template-editor.ts'),
  ]);
  const s = new Session(buildSample(findSample('editor-sablon') as Sample, sequentialIds()));
  return { s, liveEditor, windowTemplate, id: Object.keys(s.model.itemTemplates)[0]! };
}

afterEach(() => vi.unstubAllGlobals());

describe(`${N}: app.editor otevře editor šablony`, () => {
  it(`${N}: open itemTemplate otevře okno šablony; model a Zpět beze změny`, async () => {
    const { s, liveEditor, windowTemplate, id } = await app('?flags=editor-sablon');
    const model = s.model;
    expect(liveEditor(s, { open: 'itemTemplate', templateId: id })).toEqual({
      ok: true,
      data: { templateId: id },
    });
    expect(windowTemplate(s, s.active)?.id).toBe(id);
    expect(s.model).toBe(model);
    expect(s.editor.history).toEqual([]);
  });

  it(`${N}: neznámá šablona = unknown-template se seznamem šablon projektu`, async () => {
    const { s, liveEditor, windowTemplate, id } = await app('?flags=editor-sablon');
    const r = liveEditor(s, { open: 'itemTemplate', templateId: 'nic' });
    expect(r.error?.code).toBe('unknown-template');
    expect(r.error?.message).toContain(id);
    expect(windowTemplate(s, s.active)).toBeNull();
  });

  it(`${N}: s vypnutým přepínačem se okno neotevře`, async () => {
    const { s, liveEditor, windowTemplate, id } = await app('');
    expect(liveEditor(s, { open: 'itemTemplate', templateId: id }).error?.code).toBe('disabled');
    expect(windowTemplate(s, s.active)).toBeNull();
  });
});
