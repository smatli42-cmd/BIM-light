// Návrh šablon a pohledů 3.2 (SP2): seznam pohledů – složky, hromadné změny jedním krokem Zpět, dotaz view.list.
import { describe, expect, it } from 'vitest';
import { viewList } from '../../queries/view-list.ts';
import { fixture } from '../../testing/fixture.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { viewFolderName } from '../../view-folder/index.ts';
import { viewDiff } from '../../view/diff.ts';

const K = 'navrh-sablony-pohledy';

function views() {
  const f = fixture();
  const ids = ['Půdorys 2.NP', 'Půdorys 1.NP', 'Stropy 1.NP'].map(
    (name) => f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt'), name })[0] as string,
  );
  return { f, ids };
}

type Row = { name: string; folder: string | null; scale: number; locked: boolean; overrides: number };
const list = (f: ReturnType<typeof fixture>, p: object = {}) => viewList.run(f.model, p) as Row[];

describe(`${K} / část 3.2: seznam pohledů (Obsah › Pohledy)`, () => {
  it(`${K} / část 3.2: view.list řadí podle složky a názvu, ukáže zámek a počet úprav`, () => {
    const { f, ids } = views();
    f.run('view.setFolder', { viewIds: [ids[2]], folder: 'Pro statika' });
    f.run('view.setFolder', { viewIds: [ids[0], ids[1]], folder: ' Půdorysy DSP ' });
    f.run('view.setDetail', { viewId: ids[0], detail: 'fine' });
    f.run('view.setLock', { viewId: ids[2], locked: true });
    expect(list(f).map((r) => [r.folder, r.name, r.locked, r.overrides])).toEqual([
      ['Pro statika', 'Stropy 1.NP', true, 0],
      ['Půdorysy DSP', 'Půdorys 1.NP', false, 0],
      ['Půdorysy DSP', 'Půdorys 2.NP', false, 1],
    ]);
    expect(list(f, { styleId: f.style('Studie') })).toEqual([]);
    f.run('view.setFolder', { viewIds: [ids[2]], folder: '' });
    expect(viewFolderName(f.model, ids[2]!)).toBe('');
  });

  it(`${K} / část 3.2: hromadně měřítko, styl a složka jedním krokem Zpět; styl zruší úpravy`, () => {
    const { f, ids } = views();
    f.run('view.setDetail', { viewId: ids[0], detail: 'fine' });
    f.run('view.setMany', { viewIds: ids, scale: 100, styleId: f.style('Studie'), folder: 'Studie' });
    expect(list(f).map((r) => [r.scale, r.folder, r.overrides])).toEqual([
      [100, 'Studie', 0],
      [100, 'Studie', 0],
      [100, 'Studie', 0],
    ]);
    f.editor.undo();
    expect(list(f).map((r) => r.scale)).toEqual(
      [100, 100, 100].map(() => f.model.display.styles[f.style('Projekt')]!.defaultScale),
    );
  });

  it(`${K} / část 3.2: hromadně zamknout jde jen pohledy bez úprav, nebo s reset`, () => {
    const { f, ids } = views();
    f.run('view.setDetail', { viewId: ids[1], detail: 'fine' });
    expect(f.editor.execute('view.setMany', { viewIds: ids, locked: true }).ok).toBe(false);
    expect(list(f).every((r) => !r.locked)).toBe(true);
    f.run('view.setMany', { viewIds: ids, reset: true, locked: true });
    expect(list(f).map((r) => [r.locked, r.overrides])).toEqual([
      [true, 0],
      [true, 0],
      [true, 0],
    ]);
  });

  it(`${K} / část 6: rule.create založí pravidlo; prázdný název se odmítne`, () => {
    const f = fixture();
    const cond = [{ property: 'category', op: 'eq', value: 'beam' }];
    const [id] = f.run('rule.create', {
      name: 'Trámy červeně',
      conditions: cond,
      effect: { lineColor: '#c62828' },
    });
    expect(f.model.display.rules[id as string]).toMatchObject({ name: 'Trámy červeně' });
    expect(f.editor.execute('rule.create', { name: ' ', conditions: cond, effect: {} }).ok).toBe(false);
  });
});

describe(`${K} / část 7: ukázka pohledy-upravy a dům`, () => {
  it.each(['pohledy-upravy', 'dum'])(`${K} / část 7: %s – pohled s úpravami (3) a zamčený pohled`, (key) => {
    const m = buildSample(findSample(key)!, sequentialIds());
    const v = (name: string) => Object.values(m.views).find((x) => x.name === name)!;
    expect(viewDiff(m.display, v('Půdorys 1.NP – s úpravami')).map((e) => e.part)).toEqual([
      'layer',
      'item',
      'rule',
    ]);
    const folder = (name: string) => viewFolderName(m, v(name).id);
    expect(v('Půdorys 1.NP – podle stylu').locked).toBe(true);
    expect(folder('Půdorys 1.NP – podle stylu')).toBe('Půdorysy DSP');
    expect(folder('Půdorys 1.NP – studie')).toBe('Studie');
  });
});
