// Revize 29. 12. 2026: co převzetí nastavení nesmí v projektu přepsat, co šablona nesmí nést a co nejde do schránky.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { projectOf } from '../clipboard/testing.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { buildSample, findSample } from '../samples/index.ts';
import type { View } from '../view/types.ts';
import { fromTemplate, project, projectFile, templateFile, type Project } from './testing.ts';

const sample = (key: string, n = 0) =>
  projectOf(buildSample(must(findSample(key)), sequentialIds(n)), sequentialIds(3));
const views = (p: Project, kind: string): View[] =>
  Object.values(p.model.views).filter((v) => v.kind === kind);
const adopt = (p: Project, source: unknown, more: object = {}) =>
  p.run('project.applyStandards', { source, ...more });

describe('navrh-sablony-a-pohledy 5 / převzetí nastavení nechá obsah projektu', () => {
  it.each([
    ['situace-vykresy', 'viewId'],
    ['atyp', 'cabinetIds'],
  ] as const)('RD-54: legenda v ukázce %s zůstane omezená na své (%s)', (key, field) => {
    const p = sample(key);
    const own = () => Object.values(p.model.schedules).filter((s) => s.filter[field]);
    const before = own();
    expect(before.length).toBeGreaterThan(0);
    // Šablona z téhož projektu nic nového nenese.
    expect(() => adopt(p, templateFile(p))).toThrow('Není co převzít');
    expect(own()).toEqual(before);
  });

  it('RD-54: změnu výkazu z kanceláře převezme a výběr skříní nechá', () => {
    const p = sample('atyp');
    const id = must(Object.values(p.model.schedules).find((s) => s.filter.cabinetIds)).id;
    const src = sample('atyp');
    const was = must(src.model.schedules[id]);
    const schedules = { ...src.model.schedules, [id]: { ...was, title: 'Nový nadpis' } };
    adopt(p, templateFile({ ...src.model, schedules }), { mode: 'overwrite' });
    expect(p.model.schedules[id]).toMatchObject({ title: 'Nový nadpis', filter: was.filter });
  });

  it('navrh-situace 6: výřez, podklady a posunutá čísla parcel zůstanou podle pozemku projektu', () => {
    const p = sample('situace-vykresy');
    const parcelId = must(p.model.site?.parcels?.[0]).id;
    for (const v of views(p, 'site'))
      p.run('situace.moveNumber', { viewId: v.id, parcelId, at: { x: 1000, y: 1000 } });
    const other = sample('situace-vykresy').model;
    const far = Object.values(other.views).map((v) => {
      if (v.kind !== 'site' || !v.crop) return v;
      const { min, max } = v.crop;
      return { ...v, crop: { min: { ...min, x: min.x + 2e5 }, max: { ...max, x: max.x + 2e5 } } };
    });
    const before = views(p, 'site');
    const tpl = templateFile({ ...other, views: Object.fromEntries(far.map((v) => [v.id, v])) });
    expect(() => adopt(p, tpl)).toThrow('Není co převzít');
    expect(views(p, 'site')).toEqual(before);
  });

  it('podhledy: pohled zůstane navázaný na svůj výkres a druhý se nezaloží', () => {
    const p = sample('podhledy-vykres');
    const tpl = templateFile(p);
    const viewId = must(views(p, 'ceiling')[0]).id;
    p.run('ceiling.createSheet', { viewId });
    adopt(p, tpl);
    expect(p.model.views[viewId]?.ceilingSheet).toBeTruthy();
    expect(p.run('ceiling.createSheet', { viewId })).toEqual([]);
  });

  it('výkres kusu: jeho 3D pohled nepřepíše obyčejný pohled stejného názvu', () => {
    const p = sample('obsah-dlouhy');
    const v = must(Object.values(p.model.views3d).find((x) => x.piece));
    const q = project(1);
    q.run('view3d.create', { name: v.name });
    adopt(p, projectFile(q), { parts: { views3d: [v.name] } });
    expect(p.model.views3d[v.id]).toEqual(v);
  });
});

describe('navrh-sablony-a-pohledy 4.1 / šablona nenese vazby na prvky', () => {
  it('pohled na podhledy bez výkresu, který v šabloně není; ani ze šablony uložené dřív', () => {
    const src = sample('podhledy-vykres');
    const viewId = must(views(src, 'ceiling')[0]).id;
    src.run('ceiling.createSheet', { viewId });
    const sheet = must(src.model.views[viewId]?.ceilingSheet);
    const tpl = templateFile(src) as { project: { views: Record<Id, object> } };
    expect(tpl.project.views[viewId]).not.toHaveProperty('ceilingSheet');
    tpl.project.views[viewId] = { ...tpl.project.views[viewId], ceilingSheet: sheet };
    expect(must(views(fromTemplate(tpl, 2), 'ceiling')[0]).ceilingSheet).toBeUndefined();
  });

  it('situace bez čísel parcel cizího pozemku', () => {
    const src = sample('situace-vykresy');
    const parcelId = must(src.model.site?.parcels?.[0]).id;
    const v = must(views(src, 'site')[0]);
    src.run('situace.moveNumber', { viewId: v.id, parcelId, at: { x: 1000, y: 1000 } });
    for (const x of views(fromTemplate(templateFile(src), 2), 'site'))
      expect(x.sitePlan?.numbers).toEqual({});
  });
});

describe('STAV-kopie-mezi-projekty / kóty a popisky bez svých prvků', () => {
  it('popisek bez svého prvku se vynechá a sám nejde', () => {
    const p = sample('popisky-rezy');
    const linked = Object.values(p.model.drafts).filter((d) => d.shape.kind === 'label' && d.shape.link);
    const draftIds = linked.map((d) => d.id);
    expect(draftIds.length).toBeGreaterThan(0);
    expect(() => p.query('clipboard.pack', { draftIds })).toThrow('Kóta a popisek');
  });

  it('kóta základů z výběru nenese odkaz na svého původce ve zdroji', () => {
    const p = sample('zaklady-vykres');
    const ids = (part: 'footings' | 'dimensions' | 'elements') => Object.keys(p.model[part]);
    const wallIds = Object.values(p.model.elements).flatMap((e) => (e.category === 'wall' ? [e.id] : []));
    const pack = p.query('clipboard.pack', {
      ...{ wallIds, footingIds: ids('footings'), dimensionIds: ids('dimensions') },
    });
    const to = project(5);
    to.run('clipboard.paste', { package: pack, storeyId: to.storeyId });
    expect(Object.keys(to.model.dimensions).length).toBeGreaterThan(0);
    expect(checkIntegrity(to.model).filter((i) => i.field === 'generatorId')).toEqual([]);
  });
});
