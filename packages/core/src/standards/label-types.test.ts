// Převzít nastavení a typy popisek (docs/navrh-editor-popisek.md, P4/4).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { defaultLabelType, labelTypesFor } from '../label/registry.ts';
import {
  errors,
  fromTemplate,
  preview,
  previewItem,
  project,
  projectFile,
  templateFile,
  type Project,
} from './testing.ts';

const P = 'navrh-editor-popisek P4/4';
const TAKE = 'project.applyStandards';
const wallNames = (p: Project) => labelTypesFor(p.model.display, 'wall').map((t) => t.name);

function office() {
  const p = project(1);
  const [own] = p.run('labelType.create', {
    ...{ target: 'wall', name: 'Značka a tloušťka' },
    rows: ['{Značka}', '{Tloušťka}'],
  }) as [Id];
  p.run('labelType.setDefault', { typeId: own });
  return { p, own, file: projectFile(p) };
}

describe(`${P}: Převzít nastavení`, () => {
  it(`${P}: vše z jiného projektu přinese typy popisek i výchozí typ; podruhé beze změny`, () => {
    const { file } = office();
    const t = project(2);
    t.run(TAKE, { source: file });
    expect(wallNames(t)).toEqual(['Značka typu', 'Značka a tloušťka']);
    expect(defaultLabelType(t.model.display, 'wall').name).toBe('Značka a tloušťka');
    expect(errors(t.model)).toEqual([]);
    expect(() => t.run(TAKE, { source: file })).toThrow('Není co převzít');
    t.editor.undo();
    expect(t.model.display.labelTypes).toBeUndefined();
  });

  it(`${P}: jen vybraný typ; jen obecná nastavení si výchozí typ dobere`, () => {
    const { file } = office();
    const a = project(2);
    a.run(TAKE, { source: file, parts: { labelTypes: ['Značka a tloušťka'] } });
    expect(wallNames(a)).toContain('Značka a tloušťka');
    expect(defaultLabelType(a.model.display, 'wall').name).toBe('Značka typu');
    const b = project(3);
    b.run(TAKE, { source: file, parts: { globals: ['labelDefaults'] } });
    expect(defaultLabelType(b.model.display, 'wall').name).toBe('Značka a tloušťka');
    expect(errors(b.model)).toEqual([]);
  });

  it(`${P}: náhled ukáže typ se stavem a počtem pohledů, přepsání zachová id a značky`, () => {
    const p = project(1);
    p.run('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    const t = project(2);
    const w = t.run('wall.create', {
      storeyId: t.storeyId,
      typeId: t.byName('wallTypes', 'Zdivo 300'),
      path: { kind: 'line', start: vec(0, 0), end: vec(4000, 0) },
    });
    t.run('wallTag.create', { wallIds: w, viewId: Object.keys(t.model.views)[0] });
    const source = projectFile(p);
    const item = previewItem(preview(t, { source }), 'labelTypes', 'Značka typu');
    expect([item.state, item.action, item.views]).toEqual(['differs', 'overwrite', 1]);
    t.run(TAKE, { source });
    expect(defaultLabelType(t.model.display, 'wall').rows).toHaveLength(2);
    expect(defaultLabelType(t.model.display, 'wall').id).toBe('label-wall-mark');
  });
});

describe(`${P}: projekt ze šablony`, () => {
  it(`${P}: úpravu neupraveného typu popisky v šabloně pozná jako změnu šablony`, () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const state = () =>
      p
        .query<{ changes: { part: string; name: string; state: string }[] }>('project.templateStatus', {
          template: templateFile(tpl, 'TPL', 2),
        })
        .changes.filter((c) => c.part === 'labelTypes')
        .map((c) => [c.name, c.state]);
    expect(state()).toEqual([]);
    tpl.run('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    expect(state()).toEqual([['Značka typu', 'template-changed']]);
  });
});
