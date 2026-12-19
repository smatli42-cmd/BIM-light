// AI scénář – sdílení šablony předmětu (docs/navrh-p2b-sablony.md 9, PS8): AI v projektu A šablonu exportuje
// (dotaz itemTemplate.export), v projektu B ji importuje (příkaz itemTemplate.import), vloží kus a přečte data
// pro výkaz (item.schedule). Upravený soubor s „eval“ ve vzorci skončí českou chybou a nic nezapíše.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import { createEmptyProject } from '../model/create.ts';
import { must } from './scenario-helpers.ts';

const P = 'navrh-p2b-sablony / PS8';

function live(name: string) {
  const registry = createCoreRegistry();
  const app = new Editor(createEmptyProject(sequentialIds(), name), { registry, newId: createGlobalId });
  const ai = new AiSession(app.model, { registry, editor: app, stepPrefix: 'AI: ' });
  const run = (cmd: string, args: object = {}) => ai.call('command.run', { name: cmd, args });
  return { app, run, storeyId: must(Object.keys(app.model.storeys)[0]) };
}

interface File {
  fileName: string;
  file: { template: { derived?: { key: string; formula: string }[] } };
}

describe(`AI scénář: ${P} – šablona do jiného projektu`, () => {
  it(`${P}: export v A → import v B → vložení → item.schedule; opakovaný import použije stávající`, () => {
    const a = live('Projekt A');
    const made = a.run('itemTemplate.create', { definition: COFFEE_TABLE });
    const tid = must((made.data as { created: string[] }).created[0]);
    const ex = a.run('itemTemplate.export', { templateId: tid }).data as File;
    expect(ex.fileName).toBe(`${COFFEE_TABLE.name}.json`);

    const b = live('Projekt B');
    const imp = b.run('itemTemplate.import', { file: JSON.stringify(ex.file) });
    expect(imp.ok).toBe(true);
    const template = must((imp.data as { created: string[] }).created[0]);
    expect(b.run('item.place', { template, storeyId: b.storeyId, point: { x: 0, y: 0 } }).ok).toBe(true);
    const rows = (b.run('item.schedule').data as { rows: { template: string; size: object }[] }).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ template: COFFEE_TABLE.name, size: { height: 420 } });

    const again = b.run('itemTemplate.import', { file: ex.file });
    expect((again.data as { created: string[] }).created).toEqual([template]);
    expect(Object.keys(b.app.model.itemTemplates)).toHaveLength(1);
  });

  it(`${P}: soubor s „eval“ ve vzorci – česká chyba s cestou, model beze změny`, () => {
    const a = live('Projekt A');
    const tid = must(
      (a.run('itemTemplate.create', { definition: COFFEE_TABLE }).data as { created: string[] }).created[0],
    );
    const { file } = a.run('itemTemplate.export', { templateId: tid }).data as File;
    const derived = (file.template.derived ?? []).map((d) => ({ ...d, formula: 'eval("1")' }));
    const b = live('Projekt B');
    const before = b.app.model;
    const r = b.run('itemTemplate.import', { file: { ...file, template: { ...file.template, derived } } });
    expect(r.ok).toBe(false);
    expect(r.error?.message).toMatch(/neznámá funkce „eval“/);
    expect(b.app.model).toBe(before);
  });
});
