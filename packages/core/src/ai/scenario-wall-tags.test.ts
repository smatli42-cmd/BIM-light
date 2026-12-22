// AI scénář značek stěn (docs/navrh-editor-popisek.md, P4/6): „u stěn piš i tloušťku“, jiný typ u jedné stěny.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  elementId: string;
  typeName: string;
  rows: string[];
}

describe('AI scénář: značky stěn', () => {
  it('navrh-editor-popisek P4/6: značka S1 / 300 všem, jedné stěně jen název, zpět na výchozí', () => {
    const c = start();
    const walls = room(c);
    const info = c.ai.call<{ views: { id: string }[] }>('project.info');
    c.ai.call('wallTag.tagAll', { viewId: must(info.views[0]).id });
    const list = () => c.ai.call<Row[]>('label.list', { target: 'wall' });
    expect(list()).toHaveLength(walls.length);
    const fields = c.ai.call<{ fields: { label: string }[] }>('labelType.fields', { target: 'wall' });
    expect(fields.fields.map((f) => f.label)).toEqual(
      expect.arrayContaining(['Značka', 'Tloušťka', 'Výška', 'Materiál jádra', 'Součinitel U']),
    );
    c.ai.call('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    expect(must(list()[0]).rows).toHaveLength(2);
    const [name] = c.ai.call<string[]>('labelType.create', {
      ...{ target: 'wall', name: 'Jen název', shape: 'none' },
      rows: ['{Název}'],
    });
    const first = must(walls[0]);
    c.ai.call('label.setType', { elementIds: [first], typeId: name });
    expect(
      list()
        .filter((r) => r.typeName === 'Jen název')
        .map((r) => r.elementId),
    ).toEqual([first]);
    c.ai.call('label.setType', { elementIds: [first], typeId: null });
    expect(new Set(list().map((r) => r.typeName))).toEqual(new Set(['Značka typu']));
  });
});
