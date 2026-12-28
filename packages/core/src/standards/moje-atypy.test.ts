// Moje atypy a předlohy podhledů v projektu, šabloně a převzetí nastavení (pokyn uživatele 2026-12-28: šablona nese
// všechno, co si uživatel do programu uloží; stejný název s jiným obsahem se nepřepíše potichu).
import { describe, expect, it } from 'vitest';
import { entryObject } from '../atyp-library/file.ts';
import { atypContent, projectAtyps } from '../atyp-library/project.ts';
import type { AtypEntry } from '../atyp-library/types.ts';
import { CEILING_PRESETS } from '../ceiling/presets.ts';
import { presetRows } from '../ceiling/own-presets.ts';
import type { Project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { fromTemplate, preview, project, projectFile, templateFile } from './testing.ts';

const P = 'pokyn uživatele 2026-12-28 / šablona nese Moje atypy';

/** Skříň s vlastním materiálem, kresleným profilem a stylem čel; vrací její id. */
function cabinet(p: Project, width = 600): string {
  const at = { storeyId: p.storeyId, point: vec(0, 0) };
  const [id] = p.run('cabinet.create', { ...at, width, height: 800, depth: 560 });
  return String(id);
}
const save = (p: Project, id: string, name: string, more: object = {}) =>
  p.run('atypLibrary.save', { id, name, ...more });
const names = (m: Model) =>
  Object.values(m.atypLibrary)
    .map((r) => `${r.name} v${r.version}`)
    .sort();
const entry = (m: Model, name: string): AtypEntry => {
  const e = projectAtyps(m).entries.find((x) => x.name === name);
  if (!e) throw new Error(`chybí ${name}`);
  return e;
};

describe(P, () => {
  it(`${P}: uložený kus je v souboru projektu a po otevření se vloží do výkresu`, () => {
    const p = project(1);
    save(p, cabinet(p), 'Dolní 60');
    const r = parseProject(serializeProject(p.model));
    if (!r.ok) throw new Error(r.error);
    expect(names(r.model)).toEqual(['Dolní 60 v1']);
    const itemId = String(Object.keys(p.model.atypLibrary)[0]);
    const [placed] = p.run('atypLibrary.place', { itemId, storeyId: p.storeyId, point: vec(3000, 0) });
    expect(p.model.cabinets[String(placed)]?.library).toMatchObject({ itemId, version: 1 });
  });

  it(`${P}: nese ho nový projekt ze šablony, Převzít nastavení i Uložit do šablony`, () => {
    const p = project(1);
    save(p, cabinet(p), 'Dolní 60', { category: 'Garsonky' });
    p.run('ceilingPreset.save', { recipe: { ...CEILING_PRESETS.band, name: 'Pás' } });
    const all = (m: Model) => [
      ...names(m),
      ...Object.values(m.atypCategories).map((c) => c.name),
      ...Object.values(m.ceilingPresets).map((c) => c.name),
    ];
    const want = ['Dolní 60 v1', 'Garsonky', 'Pás'];
    expect(all(fromTemplate(templateFile(p), 5).model)).toEqual(want);
    const t = project(2);
    t.run('project.applyStandards', { source: projectFile(p) });
    expect(all(t.model)).toEqual(want);
    const merged = p.query<{ project: Model }>('template.merge', { template: templateFile(project(3)) });
    expect(all(merged.project)).toEqual(want);
  });

  it(`${P}: položka přinese i svůj materiál, profil a styl čela`, () => {
    const p = project(1);
    const id = cabinet(p);
    const [style] = p.run('frontStyle.create', { template: 'ramove-dub', name: 'Rám kanceláře' });
    p.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'left' });
    p.run('cabinet.setFrontStyle', { cabinetId: id, path: [], styleId: style });
    save(p, id, 'Rámová');
    const made = fromTemplate(templateFile(p), 5);
    // I když je v novém projektu styl smazaný, kus si ho přinese s sebou.
    const own = Object.values(made.model.frontStyles).find((s) => s.name === 'Rám kanceláře');
    made.run('frontStyle.delete', { styleId: own?.id });
    const pkg = entry(made.model, 'Rámová').package.model;
    expect(Object.values(pkg.frontStyles).map((s) => s.name)).toContain('Rám kanceláře');
    expect(Object.keys(pkg.materials).length).toBeGreaterThan(0);
    const itemId = entry(made.model, 'Rámová').id;
    made.run('atypLibrary.place', { itemId, storeyId: made.storeyId, point: vec(0, 0) });
    expect(Object.values(made.model.frontStyles).map((s) => s.name)).toContain('Rám kanceláře');
  });

  it(`${P}: stejný název s jiným obsahem zůstane v obou podobách, stejný obsah jen jednou`, () => {
    const [a, b] = [project(1), project(2)];
    save(a, cabinet(a, 600), 'Dolní');
    save(b, cabinet(b, 900), 'Dolní');
    const mine = b.model.atypLibrary;
    b.run('project.applyStandards', { source: projectFile(a), mode: 'overwrite' });
    expect(names(b.model)).toEqual(['Dolní (2) v1', 'Dolní v1']);
    for (const [id, r] of Object.entries(mine)) expect(b.model.atypLibrary[id]).toBe(r);
    const again = preview(b, { source: projectFile(a), parts: { atypLibrary: true } });
    expect(again.parts.flatMap((x) => x.items.flatMap((i) => i.action ?? []))).toEqual(['same']);
  });

  it(`${P}: výslovné Přepsat položku vymění a zvýší verzi, aby ji kopie ve výkresu poznaly`, () => {
    const [a, b] = [project(1), project(2)];
    save(a, cabinet(a, 600), 'Dolní');
    const id = cabinet(b, 900);
    save(b, id, 'Dolní');
    b.run('project.applyStandards', { source: projectFile(a), modes: { atypLibrary: 'overwrite' } });
    expect(names(b.model)).toEqual(['Dolní v2']);
    expect(b.query<{ state: string }>('atypLibrary.linkState', { id }).state).toBe('newer');
  });

  it(`${P}: údaje zakázky a terén se do položky neuloží`, () => {
    const p = project(1, 'RD Novákovi');
    p.run('project.setInfo', { values: { clientName: 'Novákovi', officeName: 'Ateliér Vzor' } });
    save(p, cabinet(p), 'Dolní');
    expect(JSON.stringify(p.model.atypLibrary)).not.toContain('Novákovi');
  });
});

describe(`${P} / příkazy`, () => {
  const file = (e: AtypEntry) => entryObject(e);

  it(`${P}: atypLibrary.add stejnou položku nezdvojí, jinou stejného názvu přidá s číslem`, () => {
    const [a, b] = [project(1), project(2)];
    save(a, cabinet(a, 600), 'Dolní');
    b.run('atypLibrary.add', { library: file(entry(a.model, 'Dolní')) });
    b.run('atypLibrary.add', { library: [file({ ...entry(a.model, 'Dolní'), id: 'jine-id' })] });
    expect(names(b.model)).toEqual(['Dolní v1']);
    save(a, cabinet(a, 900), 'Dolní', { itemId: Object.keys(a.model.atypLibrary)[0] });
    const newer = file(entry(a.model, 'Dolní'));
    const keep = b.model;
    b.run('atypLibrary.add', { library: newer });
    expect(names(b.model)).toEqual(['Dolní (2) v2', 'Dolní v1']);
    b.editor.undo();
    expect(b.model).toBe(keep);
    b.run('atypLibrary.add', { library: newer, mode: 'skip' });
    expect(names(b.model)).toEqual(['Dolní v1']);
    b.run('atypLibrary.add', { library: newer, mode: 'replace' });
    expect(names(b.model)).toEqual(['Dolní v2']);
  });

  it(`${P}: atypLibrary.edit přejmenuje, přesune, zdvojí a smaže jedním krokem Zpět`, () => {
    const p = project(1);
    save(p, cabinet(p), 'Dolní');
    const id = String(Object.keys(p.model.atypLibrary)[0]);
    const content = atypContent(entry(p.model, 'Dolní'));
    p.run('atypLibrary.edit', { op: 'rename', id, name: 'Dolní 60' });
    p.run('atypLibrary.edit', { op: 'move', id, category: 'Garsonky' });
    expect(entry(p.model, 'Dolní 60')).toMatchObject({ category: 'Garsonky', version: 1 });
    expect(atypContent(entry(p.model, 'Dolní 60'))).toBe(content);
    p.run('atypLibrary.edit', { op: 'duplicate', id });
    expect(names(p.model)).toEqual(['Dolní 60 (2) v1', 'Dolní 60 v1']);
    p.run('atypLibrary.edit', { op: 'renameCategory', from: 'Garsonky', name: 'Malé byty' });
    expect(Object.values(p.model.atypCategories).map((c) => c.name)).toEqual(['Malé byty']);
    p.run('atypLibrary.edit', { op: 'delete', id });
    expect(names(p.model)).toEqual(['Dolní 60 (2) v1']);
    p.editor.undo();
    expect(names(p.model)).toHaveLength(2);
    expect(p.editor.execute('atypLibrary.edit', { op: 'move', id }).ok).toBe(false);
  });

  it(`${P}: nečitelná položka projekt nezablokuje a zůstane v něm`, () => {
    const p = project(1);
    save(p, cabinet(p), 'Dolní');
    const [r] = Object.values(p.model.atypLibrary);
    if (!r) throw new Error('chybí');
    const m = { ...p.model, atypLibrary: { [r.id]: { ...r, data: '{}' } } };
    const back = parseProject(serializeProject(m));
    expect(back.ok && names(back.model)).toEqual(['Dolní v1']);
    expect(projectAtyps(m).broken.map((b) => b.name)).toEqual(['Dolní']);
  });
});

describe(`${P} / předlohy podhledů`, () => {
  const band = { ...CEILING_PRESETS.band, name: 'Pás' };

  it(`${P}: předloha projektu založí podhled a shodná se nezdvojí`, () => {
    const p = project(1);
    const [id] = p.run('ceilingPreset.save', { recipe: band });
    p.run('ceilingPreset.save', { recipe: band });
    p.run('ceilingPreset.save', { recipe: { ...band, lower: 50 } });
    expect(Object.values(p.model.ceilingPresets).map((x) => x.name)).toEqual(['Pás', 'Pás 2']);
    const points = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
    const [c] = p.run('ceiling.create', { storeyId: p.storeyId, points, presetId: id });
    expect(p.model.ceilings[String(c)]?.levels).toHaveLength(1);
    p.run('ceilingPreset.delete', { presetId: id });
    expect(p.model.ceilings[String(c)]?.levels).toHaveLength(1);
  });

  it(`${P}: předloha vezme do šablony i skladbu, na kterou odkazuje`, () => {
    const [p, t] = [project(1), project(2)];
    const [typeId] = p.run('ceilingType.create', { from: 'po1', name: 'Akustika' });
    const levels = band.levels.map((l) => ({ ...l, typeId }));
    p.run('ceilingPreset.save', { recipe: { ...band, levels } });
    t.run('project.applyStandards', { source: projectFile(p), parts: { ceilingPresets: true } });
    const [got] = Object.values(t.model.ceilingPresets);
    expect(t.model.ceilingTypes[got?.levels[0]?.typeId ?? '']?.name).toBe('Akustika');
  });

  it(`${P}: seznam ukáže projekt a prohlížeč dohromady, stejné jednou, jinou stejného názvu obě`, () => {
    const p = project(1);
    p.run('ceilingPreset.save', { recipe: band });
    p.run('ceilingPreset.save', { recipe: { ...CEILING_PRESETS.drop, name: 'Linka' } });
    const rows = presetRows(p.model, [band, { ...band, name: 'Linka' }]);
    expect(rows.map((r) => [r.preset.name, r.browser, !!r.projectId])).toEqual([
      ['Pás', true, true],
      ['Linka', true, false],
      ['Linka', false, true],
    ]);
  });
});
