// Editor vlastní šablony pro AI (PS6): app.editor { open: 'itemTemplate' } otevře okno šablony jako editor skříně;
// neznámá šablona = chyba. Model ani Zpět se nemění.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { liveEditor } from '../ai/live/live-editor.ts';
import { Session } from './session.ts';
import { windowTemplate } from './template-editor.ts';

const N = 'navrh-p2b-sablony PS6 / AI';
const app = () => new Session(buildSample(findSample('editor-sablon') as Sample, sequentialIds()));

describe(`${N}: app.editor otevře editor šablony`, () => {
  it(`${N}: open itemTemplate otevře okno šablony; model a Zpět beze změny`, () => {
    const s = app();
    const id = Object.keys(s.model.itemTemplates)[0]!;
    const model = s.model;
    expect(liveEditor(s, { open: 'itemTemplate', templateId: id })).toEqual({
      ok: true,
      data: { templateId: id },
    });
    expect(windowTemplate(s, s.active)?.id).toBe(id);
    expect(s.model).toBe(model);
    expect(s.editor.history).toEqual([]);
  });

  it(`${N}: neznámá šablona = unknown-template se seznamem šablon projektu`, () => {
    const s = app();
    const r = liveEditor(s, { open: 'itemTemplate', templateId: 'nic' });
    expect(r.error?.code).toBe('unknown-template');
    expect(r.error?.message).toContain(Object.keys(s.model.itemTemplates)[0]!);
    expect(windowTemplate(s, s.active)).toBeNull();
  });
});
