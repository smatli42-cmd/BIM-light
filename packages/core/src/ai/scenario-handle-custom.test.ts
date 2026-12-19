// AI scénář – vlastní madlo z popisu (docs/STAV-p2b.md KOV, pokyn uživatele 2026-12-19): AI přečte vzor
// úchytky v jazyce šablon, složí oblé třmenové madlo, v jedné dávce ho uloží a dá na dvířka skříně a nastaví
// polohu jako u vestavěných madel; celé = jeden krok Zpět „AI: …“.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { createEmptyProject } from '../model/create.ts';
import { must } from './scenario-helpers.ts';

const P = 'STAV-p2b / KOV';

function live() {
  const registry = createCoreRegistry();
  const app = new Editor(createEmptyProject(sequentialIds(), 'Ukázkový dům'), {
    registry,
    newId: createGlobalId,
  });
  const ai = new AiSession(app.model, { registry, editor: app, stepPrefix: 'AI: ' });
  const run = (name: string, args: object = {}) => ai.call('command.run', { name, args });
  const storeyId = must(Object.keys(app.model.storeys)[0]);
  return { app, ai, run, storeyId };
}

describe(`AI scénář: ${P} – vlastní madlo z popisu`, () => {
  it(`${P} 7: AI udělá oblé madlo z popisu (třmen, rozteč 128, průměr 12, odstup 35) a dá ho na dvířka`, () => {
    const { app, ai, run, storeyId } = live();
    const made = run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      height: 720,
      depth: 560,
    });
    const cabinetId = must((made.data as { created: string[] }).created[0]);
    expect(run('cabinet.setSpace', { cabinetId, path: [], front: 'door' }).ok).toBe(true);
    const before = app.history.length;

    const lang = run('itemTemplate.language').data as { frontHandle: { example: CustomTemplateDef } };
    const definition = { ...lang.frontHandle.example, name: 'Třmen oblý 128' };
    expect(run('itemTemplate.evaluate', { definition }).data).toMatchObject({ issues: [], failed: [] });

    expect(ai.call('ai.batch', { action: 'begin', label: 'Oblé madlo na dvířka' }).ok).toBe(true);
    const tpl = run('itemTemplate.create', { definition });
    const template = must((tpl.data as { created: string[] }).created[0]);
    expect(run('cabinet.setSpace', { cabinetId, path: [], handle: { template } }).ok).toBe(true);
    const pos = { cabinetId, path: [], orient: 'vertical', place: 'top', edge: 60 };
    expect(run('cabinet.setHandle', pos).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'commit' })).toMatchObject({ ok: true, data: { steps: 1 } });
    expect(app.history.slice(before)).toEqual(['AI: Oblé madlo na dvířka']);

    const parts = run('cabinet.parts', { cabinetId }).data as {
      handles: { kind: string; typeId: string; box: { dz: number } }[];
    }[];
    const h = must(parts[0]?.handles[0]);
    expect(app.model.itemTypes[h.typeId]?.source).toEqual({ custom: template });
    expect(h.box.dz).toBe(140);
  });
});
