// AI scénář – vlastní podnož stolu a podpěra police (docs/STAV-tvary-3d.md D 8, uživatel 2026-12-22): AI najde
// díly dotazem, složí podnož podle vzoru jazyka, v jedné dávce ji dá pod stůl a konzole pod polici.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { createEmptyProject } from '../model/create.ts';
import { must } from './scenario-helpers.ts';

const P = 'STAV-tvary-3d / D 8';

function live() {
  const registry = createCoreRegistry();
  const project = createEmptyProject(sequentialIds(), 'Ukázkový dům');
  const app = new Editor(project, { registry, newId: createGlobalId });
  const ai = new AiSession(app.model, { registry, editor: app, stepPrefix: 'AI: ' });
  const run = (name: string, args: object = {}) => ai.call('command.run', { name, args });
  const made = (name: string, args: object) =>
    must((run(name, args).data as { created: string[] } | undefined)?.created[0]);
  const storeyId = must(Object.keys(app.model.storeys)[0]);
  return { app, ai, run, made, storeyId };
}

interface PartRow {
  id: string;
  name: string;
  mount: string;
  inProject: boolean;
  uses: { name: string }[];
}

describe(`AI scénář: ${P} – vlastní podnož a podpěra`, () => {
  it(`${P}: podnož z popisu pod stůl a ohýbané konzole pod polici v jedné dávce = jeden krok Zpět`, () => {
    const { app, ai, run, made, storeyId } = live();
    const at = { storeyId, point: { x: 0, y: 0 } };
    const tableId = made('cabinet.createTable', { ...at, width: 2000, depth: 900, height: 750 });
    const cabinetId = made('cabinet.create', {
      ...{ storeyId, point: { x: 0, y: 3000 }, width: 900, height: 800, depth: 300 },
    });
    run('cabinet.setSpace', { cabinetId, path: [], front: 'none', shelves: 1 });
    const before = app.history.length;

    const offered = run('cabinet.partTemplates', {}).data as PartRow[];
    const hard = offered.filter((x) => x.mount !== 'upholstery');
    expect(hard.map((x) => [x.name, x.mount, x.inProject])).toEqual([
      ['Rám X', 'tableBase', false],
      ['Rám lichoběžník', 'tableBase', false],
      ['Ližiny', 'tableBase', false],
      ['Ohýbaná konzole', 'shelfSupport', false],
      ['Kuželová noha', 'leg', false],
      ['Vlásenková noha', 'leg', false],
    ]);
    const lang = run('itemTemplate.language').data as {
      furnitureParts: { exampleBase: CustomTemplateDef };
    };
    const definition = { ...lang.furnitureParts.exampleBase, name: 'Rám X kovárna' };
    expect(run('itemTemplate.evaluate', { definition }).data).toMatchObject({ issues: [], failed: [] });

    expect(ai.call('ai.batch', { action: 'begin', label: 'Podnož a konzole' }).ok).toBe(true);
    const template = made('itemTemplate.create', { definition });
    expect(run('cabinet.setTable', { cabinetId: tableId, basePart: { template } }).ok).toBe(true);
    const host = app.model.cabinets[cabinetId]?.boards.find((b) => b.role.startsWith('shelf'))?.id;
    const part = { template: 'bent-bracket' };
    expect(run('cabinet.addFitting', { cabinetId, kind: 'bracket', host, count: 2, part }).ok).toBe(true);
    expect(ai.call('ai.batch', { action: 'commit' })).toMatchObject({ ok: true, data: { steps: 1 } });
    expect(app.history.slice(before)).toEqual(['AI: Podnož a konzole']);

    const count = () =>
      Object.values(app.model.cabinets).reduce((n, c) => n + cabinetCustomParts(app.model, c).length, 0);
    expect(count()).toBe(4);
    const rows = run('cabinet.partTemplates', {}).data as PartRow[];
    expect(rows.find((x) => x.name === 'Rám X kovárna')?.uses).toHaveLength(1);
    expect(run('cabinet.check', {}).data).toEqual([]);
    app.undo();
    expect(count()).toBe(0);
    expect(Object.keys(app.model.itemTemplates)).toEqual([]);
  });
});
