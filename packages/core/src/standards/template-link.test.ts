// Projekt a jeho šablona (návrh šablon a pohledů 5.2 Uložit do šablony, 5.3 aktualizace ze změněné šablony):
// projekt si pamatuje šablonu, verzi a otisky položek; podle nich pozná, co se změnilo v šabloně, co v něm
// a co na obou stranách. Automaticky se nic neaktualizuje.
import { describe, expect, it } from 'vitest';
import type { Model, TemplateRef } from '../model/types.ts';
import { displayId, errors, fromTemplate, project, templateFile, type Project } from './testing.ts';
import type { StandardsPreview } from './preview.ts';
import type { StandardsReport } from './types.ts';

interface Status {
  templateRef: { id: string; name: string; version: number } | null;
  linked: boolean;
  newer: boolean;
  changes: { part: string; id: string; name: string; state: string }[];
  update: Record<string, string[]>;
}
interface Merge {
  project: Model;
  report: StandardsReport;
  link: TemplateRef | null;
}

const status = (p: Project, template: unknown) => p.query<Status>('project.templateStatus', { template });
const styleId = (p: Project, name: string) => displayId(p.model, 'styles', name);
const scale = (m: Model, name: string) => m.display.styles[displayId(m, 'styles', name)]?.hatchScale;
const stateOf = (s: Status, part: string, name: string) =>
  s.changes.find((c) => c.part === part && c.name === name)?.state;

describe('navrh-sablony-pohledy / část 5.3: aktualizace projektu ze změněné šablony', () => {
  it('navrh-sablony-pohledy / část 5.3: nový projekt ze šablony zná její id, verzi a otisky; beze změn se nic nehlásí', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    expect(p.query<Status>('project.templateStatus', {}).templateRef).toEqual({
      id: 'TPL',
      name: 'Kancelář',
      version: 1,
    });
    expect(Object.keys(p.model.project.templateRef?.items ?? {}).length).toBeGreaterThan(20);
    expect(status(p, templateFile(tpl))).toMatchObject({
      linked: true,
      newer: false,
      changes: [],
      update: {},
    });
  });

  it('navrh-sablony-pohledy / část 5.3: rozliší změnu v šabloně, v projektu a na obou stranách; převezme jen změny šablony', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    // Šablona verze 2: změněný styl Projekt a Elektro, nový styl Pro statika.
    tpl.run('style.setHatchScale', { styleId: styleId(tpl, 'Projekt'), hatchScale: 2 });
    tpl.run('style.setHatchScale', { styleId: styleId(tpl, 'Elektro'), hatchScale: 3 });
    tpl.run('style.create', { name: 'Pro statika', preset: 'project' });
    const v2 = templateFile(tpl, 'TPL', 2);
    // Projekt mezitím změnil Studii a Elektro.
    p.run('style.setHatchScale', { styleId: styleId(p, 'Studie'), hatchScale: 1.5 });
    p.run('style.setHatchScale', { styleId: styleId(p, 'Elektro'), hatchScale: 2.5 });

    const s = status(p, v2);
    expect(s).toMatchObject({ linked: true, newer: true });
    expect(stateOf(s, 'styles', 'Projekt')).toBe('template-changed');
    expect(stateOf(s, 'styles', 'Pro statika')).toBe('new');
    expect(stateOf(s, 'styles', 'Studie')).toBe('project-changed');
    expect(stateOf(s, 'styles', 'Elektro')).toBe('both-changed');
    expect(s.update['styles']?.sort()).toEqual([styleId(tpl, 'Projekt'), styleId(tpl, 'Pro statika')].sort());

    const before = p.model;
    p.run('project.applyStandards', { source: v2, parts: s.update });
    expect(scale(p.model, 'Projekt')).toBe(2);
    expect(scale(p.model, 'Studie')).toBe(1.5);
    expect(scale(p.model, 'Elektro')).toBe(2.5);
    expect(styleId(p, 'Pro statika')).toBeTruthy();
    expect(p.model.project.templateRef).toMatchObject({ id: 'TPL', version: 2 });
    expect(errors(p.model)).toEqual([]);
    // Po převzetí zbývají jen položky, které projekt změnil sám.
    const after = status(p, v2);
    expect(after.newer).toBe(false);
    expect(after.changes.map((c) => `${c.name}:${c.state}`).sort()).toEqual([
      'Elektro:both-changed',
      'Studie:project-changed',
    ]);
    expect(after.update).toEqual({});
    p.editor.undo();
    expect(p.model).toBe(before);
  });

  it('navrh-sablony-pohledy / část 5.3: styl přejmenovaný v šabloně se v jejím projektu přejmenuje (pár podle id), jinde přibude', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const id = styleId(p, 'Projekt');
    tpl.run('style.rename', { styleId: styleId(tpl, 'Projekt'), name: 'Projekt DPS' });
    const v2 = templateFile(tpl, 'TPL', 2);
    p.run('project.applyStandards', { source: v2, parts: { styles: ['Projekt DPS'] } });
    expect(styleId(p, 'Projekt DPS')).toBe(id);
    expect(
      Object.values(p.model.display.styles)
        .map((x) => x.name)
        .sort(),
    ).toEqual(['Elektro', 'Nábytek', 'Projekt DPS', 'Studie']);
    // Cizí projekt (nevznikl z této šablony) má stejná id jen náhodou: páruje se podle názvu, styl přibude.
    const other = project(1);
    other.run('project.applyStandards', { source: v2, parts: { styles: ['Projekt DPS'] } });
    expect(
      Object.values(other.model.display.styles)
        .map((x) => x.name)
        .sort(),
    ).toEqual(['Elektro', 'Nábytek', 'Projekt', 'Projekt DPS', 'Studie']);
    expect(errors(other.model)).toEqual([]);
    // Převzetí z cizí šablony odkaz projektu na vlastní šablonu nepřepíše.
    const foreign = templateFile(tpl, 'JINA', 7, 'Jiná');
    tpl.run('style.create', { name: 'Navíc', preset: 'study' });
    p.run('project.applyStandards', {
      source: templateFile(tpl, 'JINA', 7, 'Jiná'),
      parts: { styles: ['Navíc'] },
    });
    expect(foreign).toBeTruthy();
    expect(p.model.project.templateRef).toMatchObject({ id: 'TPL', version: 2 });
  });

  it('navrh-sablony-pohledy / část 5.3: položka smazaná v projektu se hlásí jako odebraná a sama se nevrací', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    p.run('style.delete', { styleId: styleId(p, 'Elektro'), replaceWith: styleId(p, 'Projekt') });
    const s = status(p, templateFile(tpl));
    expect(stateOf(s, 'styles', 'Elektro')).toBe('removed');
    expect(s.update['styles']).toBeUndefined();
  });
});

describe('navrh-sablony-pohledy / část 5.2: uložit do šablony', () => {
  const merge = (p: Project, params: Record<string, unknown>) => p.query<Merge>('template.merge', params);

  it('navrh-sablony-pohledy / část 5.2: nový styl projektu jde do šablony se závislostmi; šablona zůstane bez prvků a celistvá', () => {
    const tpl = project(1);
    const v1 = templateFile(tpl);
    const p = fromTemplate(v1, 2);
    p.run('style.create', { name: 'Pro statika', preset: 'project' });
    const before = p.model;
    const r = merge(p, { template: v1, parts: { styles: ['Pro statika'] } });
    expect(p.model).toBe(before);
    expect(
      r.report.items
        .filter((i) => i.action === 'add')
        .map((i) => `${i.part}:${i.name}`)
        .sort(),
    ).toEqual(['layerCombinations:Pro statika', 'styles:Pro statika']);
    const style = r.project.display.styles[displayId(r.project, 'styles', 'Pro statika')];
    expect(r.project.display.layerCombinations[style?.layerCombinationId ?? '']).toBeDefined();
    expect(Object.keys(r.project.elements)).toEqual([]);
    expect(errors(r.project)).toEqual([]);
    expect(r.link).toMatchObject({ id: 'TPL', name: 'Kancelář', version: 2 });
    // Po uložení nové verze a zápisu odkazu projekt ví, že má stav šablony.
    const v2 = templateFile(r.project, 'TPL', 2);
    p.run('project.linkTemplate', r.link);
    expect(status(p, v2)).toMatchObject({ linked: true, newer: false, changes: [] });
  });

  it('navrh-sablony-pohledy / část 5.2: změněný styl přepíše styl šablony pod jejím id; ostatní části šablony se nemění', () => {
    const tpl = project(1);
    const v1 = templateFile(tpl);
    const p = fromTemplate(v1, 2);
    p.run('style.setHatchScale', { styleId: styleId(p, 'Projekt'), hatchScale: 2 });
    p.run('style.setHatchScale', { styleId: styleId(p, 'Studie'), hatchScale: 2.5 });
    const r = merge(p, { template: v1, parts: { styles: ['Projekt'] } });
    expect(displayId(r.project, 'styles', 'Projekt')).toBe(styleId(tpl, 'Projekt'));
    expect(scale(r.project, 'Projekt')).toBe(2);
    expect(scale(r.project, 'Studie')).toBe(1);
    expect(r.report.counts).toMatchObject({ overwrite: 1, add: 0 });
    expect(Object.keys(r.project.materials)).toEqual(Object.keys(tpl.model.materials));
    // Studie zůstala změněná jen v projektu: po uložení ji projekt dál hlásí jako svou změnu.
    p.run('project.linkTemplate', r.link);
    const s = status(p, templateFile(r.project, 'TPL', 2));
    expect(s.changes.map((c) => `${c.name}:${c.state}`)).toEqual(['Studie:project-changed']);
  });

  it('navrh-sablony-pohledy / část 5.2: režim „jen nové“ šablonu nepřepíše a nečitelná šablona se odmítne', () => {
    const tpl = project(1);
    const v1 = templateFile(tpl);
    const p = fromTemplate(v1, 2);
    p.run('style.setHatchScale', { styleId: styleId(p, 'Projekt'), hatchScale: 2 });
    const r = merge(p, { template: v1, parts: { styles: ['Projekt'] }, mode: 'new-only' });
    expect(scale(r.project, 'Projekt')).toBe(1);
    expect(r.report.counts).toMatchObject({ overwrite: 0, skip: 1 });
    const bad = p.editor.query('template.merge', { template: { format: 'jiny' } });
    expect(bad.ok).toBe(false);
  });

  it('navrh-sablony-pohledy / část 5.2: náhled uložení do šablony (previewOnly) odpovídá tomu, co uložení udělá', () => {
    const v1 = templateFile(project(1));
    const p = fromTemplate(v1, 2);
    p.run('style.create', { name: 'Pro statika', preset: 'project' });
    p.run('style.setHatchScale', { styleId: styleId(p, 'Projekt'), hatchScale: 2 });
    const params = { template: v1, parts: { styles: true } };
    const pre = p.query<StandardsPreview>('template.merge', { ...params, previewOnly: true });
    const items = pre.parts.find((x) => x.key === 'styles')?.items ?? [];
    const of = (name: string) => items.find((i) => i.name === name);
    expect(of('Pro statika')).toMatchObject({ state: 'new', action: 'add', selected: true });
    expect(of('Projekt')).toMatchObject({ action: 'overwrite', selected: true });
    expect(of('Studie')).toMatchObject({ state: 'same', action: 'same' });
    expect(pre.counts).toEqual(merge(p, params).report.counts);
  });
});
