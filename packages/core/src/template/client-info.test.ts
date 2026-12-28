// Šablona nenese údaje klienta a stavby (pokyn uživatele 2026-12-28) a na přání nese prázdné výkresové listy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { TITLE_BLOCK_CZ } from '../sheet/title-block-cells.ts';
import { errors, fromTemplate, project, templateFile } from '../standards/testing.ts';
import { parseTemplate, serializeTemplate } from './file.ts';
import { templateModel } from './strip.ts';
import { DEFAULT_TEMPLATE_PARTS, type TemplateParts } from './types.ts';

const P = 'pokyn uživatele 2026-12-28 / šablona bez údajů klienta';

const OFFICE = { officeName: 'Ateliér Vzor', chiefDesigner: 'Ing. arch. Jana Vzorová' };
const CLIENT = { projectName: 'RD Ukázkovi', clientName: 'Rodina Ukázkova', buildingName: 'Dům na kopci' };

function filled() {
  const p = project(1, 'Zakázka Ukázkovi');
  p.run('project.setInfo', { values: { ...OFFICE, ...CLIENT } });
  p.run('project.addInfoField', { label: 'Číslo smlouvy', group: 'client', value: '12/2026' });
  p.run('project.addInfoField', { label: 'Motto', group: 'office', value: 'Stavíme s klidem' });
  return p;
}
const KEPT = { ...OFFICE, custom2: 'Stavíme s klidem' };
const labels = (m: Model) => m.project.info?.custom?.map((c) => c.label);
const file = (project: Model): unknown =>
  JSON.parse(
    serializeTemplate({ id: 'TPL', name: 'Stará', description: '', version: 1, savedAt: '', project }),
  );

describe(P, () => {
  it(`${P}: zůstane kancelář, projektanti a názvy všech vlastních polí; název zakázky v šabloně není`, () => {
    const p = filled();
    const m = templateModel(p.model);
    expect(m.project.info?.values).toEqual(KEPT);
    expect(labels(m)).toEqual(['Číslo smlouvy', 'Motto']);
    expect(JSON.stringify(m)).not.toMatch(/Ukázkov|kopci|12\/2026/);
    expect(p.model.project.info?.values).toMatchObject({ clientName: CLIENT.clientName });
  });

  it(`${P}: ani volba „Včetně prvků“ údaje klienta neponese`, () => {
    const m = templateModel(filled().model, { ...DEFAULT_TEMPLATE_PARTS, elements: true });
    expect(m.project.info?.values).toEqual(KEPT);
  });

  it(`${P}: starší šablona, která je v sobě ještě má, je do nového projektu nepřenese`, () => {
    const old = { ...templateModel(project(2).model), project: filled().model.project };
    // Otevření šablony nic nezahazuje (převody od vydání 1), údaje odebere až její použití.
    const read = parseTemplate(file(old));
    expect(read.ok && read.template.project.project.info?.values).toMatchObject({
      buildingName: 'Dům na kopci',
    });
    const made = fromTemplate(file(old), 3);
    expect(made.model.project.info?.values).toEqual(KEPT);
    expect(labels(made.model)).toEqual(['Číslo smlouvy', 'Motto']);
    expect(errors(made.model)).toEqual([]);
  });

  it(`${P}: Uložit do šablony je do ní nezapíše`, () => {
    const r = filled().query<{ project: Model }>('template.merge', { template: templateFile(project(4)) });
    expect(r.project.project.info?.values).toEqual(KEPT);
    const old = file({ ...templateModel(project(5).model), project: filled().model.project });
    const next = project(6).query<{ project: Model }>('template.merge', { template: old });
    expect(next.project.project.info?.values).toEqual(KEPT);
    expect(next.project.project.name).toBe('Šablona');
  });
});

const L = 'pokyn uživatele 2026-12-28 / prázdné výkresové listy';

describe(L, () => {
  function withSheet() {
    const p = project(1);
    const [titleBlockId] = p.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: 'Kancelář' });
    const [folderId] = p.run('sheetFolder.create', { name: 'Statika', prefix: 'D.1.2' });
    const format = { key: 'A3', landscape: true };
    const [sheetId] = p.run('sheet.create', { folderId, name: 'Půdorys 1.NP', format }) as [Id];
    p.run('sheet.update', { sheetId, titleBlockId, data: { issueDate: '2026-12-28' } });
    const [viewId] = p.run('view.save', { viewId: Object.keys(p.model.views)[0], name: 'Stropy' });
    p.run('sheet.place', {
      sheetId,
      source: { kind: 'view', id: viewId },
      at: vec(20, 20),
    });
    return { p, sheetId, titleBlockId, folderId };
  }
  const parts: TemplateParts = { ...DEFAULT_TEMPLATE_PARTS, sheets: true };

  it(`${L}: výchozí je vypnuto; zapnuté nesou formát, razítko a složku, ne kresby ani údaje vydání`, () => {
    const { p, sheetId, titleBlockId, folderId } = withSheet();
    expect(p.model.sheets[sheetId]?.drawings).toHaveLength(1);
    expect(templateModel(p.model).sheets).toEqual({});
    const m = templateModel(p.model, parts);
    expect(m.sheets[sheetId]).toMatchObject({
      ...{ name: 'Půdorys 1.NP', titleBlockId, folderId, drawings: [], data: {} },
      format: p.model.sheets[sheetId]?.format,
    });
    const made = fromTemplate(file(m), 5);
    const [sheet] = Object.values(made.model.sheets);
    expect(sheet?.drawings).toEqual([]);
    expect(made.model.titleBlocks[sheet?.titleBlockId ?? '']?.name).toBe('Kancelář');
    expect(errors(made.model)).toEqual([]);
  });

  it(`${L}: list pojmenovaný sám podle kresby si název nechá`, () => {
    const { p, sheetId } = withSheet();
    const { name: _n, ...unnamed } = p.model.sheets[sheetId] as { name?: string };
    const m = { ...p.model, sheets: { [sheetId]: unnamed } } as unknown as Model;
    expect(templateModel(m, parts).sheets[sheetId]?.name).toBeTruthy();
  });
});
