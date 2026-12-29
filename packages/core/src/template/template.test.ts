// Testy šablony projektu (navrh-sablony-pohledy část 4, SP3): bez prvků, tam a zpět beze ztráty, nový projekt.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { HOUSE } from '../samples/house.ts';
import { findSample } from '../samples/index.ts';
import { packStandards } from '../standards/package.ts';
import { builtinTemplate, builtinTemplates, BUILTIN_BASIC, BUILTIN_HOUSE } from './builtin.ts';
import { parseTemplate, serializeTemplate } from './file.ts';
import { projectFromTemplate } from './new-project.ts';
import { templateModel, TEMPLATE_ELEMENT_PARTS } from './strip.ts';
import { summarizeTemplate } from './summary.ts';
import type { Template } from './types.ts';

const house = buildSample(HOUSE, sequentialIds());
const errors = (m: Template['project']) => checkIntegrity(m).filter((i) => i.severity === 'error');
const tpl = (project: Template['project']): Template => ({
  id: 'T1',
  name: 'Kancelář',
  description: 'firemní standard',
  version: 3,
  savedAt: '2026-12-08T10:00:00.000Z',
  project,
});

describe('navrh-sablony-pohledy / část 4.1: obsah šablony', () => {
  const m = templateModel(house);

  it('šablona nemá prvky, vztahy ani georeferenci a je celistvá', () => {
    for (const p of TEMPLATE_ELEMENT_PARTS.filter((x) => x !== 'drafts'))
      expect(Object.keys(m[p]), p).toHaveLength(0);
    // Z 2D kresby zůstane jen kresba značek a vlastních razítek (revize 2026-12-24, RD-5).
    expect(Object.values(m.drafts).map((d) => d.owner.kind)).toEqual(['block']);
    expect(m.project.georef).toEqual({ sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 0 });
    expect(errors(m)).toEqual([]);
  });

  it('nese nastavení zobrazení, typy, materiály, podlaží a uložené pohledy beze změny', () => {
    expect(m.display).toEqual(house.display);
    expect(m.wallTypes).toEqual(house.wallTypes);
    expect(m.materials).toEqual(house.materials);
    expect(m.storeys).toEqual(house.storeys);
    expect(Object.keys(m.views)).toEqual(Object.keys(house.views));
    expect(m.viewFolders).toEqual(house.viewFolders);
    expect(Object.values(m.viewFolders).some((f) => f.items.length)).toBe(true);
  });

  it('pohledy nesou jen nastavení, ne odkazy na prvky', () => {
    for (const v of Object.values(m.views)) {
      expect(v.hiddenElements).toBeUndefined();
      expect(v.elementOverrides).toEqual({});
    }
  });

  it('bez podlaží zůstane jen podlaží ±0,000 a jeho pohledy; bez pohledů jeden na podlaží', () => {
    const one = templateModel(house, { storeys: false, views: true, elements: false });
    expect(Object.values(one.storeys).map((s) => s.elevation)).toEqual([0]);
    expect(errors(one)).toEqual([]);
    const few = templateModel(house, { storeys: true, views: false, elements: false });
    expect(Object.keys(few.views)).toHaveLength(Object.keys(house.storeys).length);
    expect(errors(few)).toEqual([]);
  });

  it('volba „včetně prvků“ prvky ponechá (firemní razítko, typický detail)', () => {
    const all = templateModel(house, { storeys: false, views: true, elements: true });
    expect(all.elements).toEqual(house.elements);
    expect(summarizeTemplate(all).elements).toBeGreaterThan(0);
  });
});

describe('navrh-sablony-pohledy / část 4.3: soubor .bimtpl', () => {
  it('šablona tam a zpět beze ztráty', () => {
    const t = tpl(templateModel(house));
    const r = parseTemplate(serializeTemplate(t));
    expect(r.ok && r.template).toEqual(t);
  });

  it('poškozený soubor se nenačte a řekne proč', () => {
    const good = JSON.parse(serializeTemplate(tpl(templateModel(house)))) as Record<string, unknown>;
    const bad = (x: unknown) => {
      const r = parseTemplate(typeof x === 'string' ? x : JSON.stringify(x));
      return r.ok ? '' : r.error;
    };
    expect(bad('{nesmysl')).toMatch(/JSON/);
    expect(bad({ ...good, format: 'bim-light-project' })).toMatch(/není šablona/);
    expect(bad({ ...good, name: '' })).toMatch(/název/);
    expect(bad({ ...good, version: 0 })).toMatch(/verze/);
    expect(bad({ ...good, project: 5 })).toMatch(/projekt/);
    const project = good['project'] as Record<string, unknown>;
    expect(bad({ ...good, project: { ...project, wallTypes: 3 } })).toMatch(/poškozen/);
    expect(bad({ ...good, project: { ...project, schemaVersion: 9999 } })).toMatch(/novější/);
  });
});

describe('navrh-sablony-pohledy / část 4.2: nový projekt ze šablony', () => {
  const t = tpl(templateModel(house));
  const m = projectFromTemplate(t, sequentialIds(5000), 'Bytový dům Lipová');

  it('projekt má nové id, název a pamatuje si šablonu (templateRef pro SP4)', () => {
    expect(m.project.id).not.toBe(house.project.id);
    expect(m.project.name).toBe('Bytový dům Lipová');
    expect(m.project.templateRef).toMatchObject({ id: 'T1', name: 'Kancelář', version: 3 });
    // Otisky položek šablony = výchozí stav pro „šablona má změny“ (návrh šablon a pohledů 5.3).
    const prints = m.project.templateRef?.items ?? {};
    for (const id of Object.keys(m.wallTypes)) expect(prints[`wallTypes/${id}`]).toBeTruthy();
  });

  it('šablona „včetně prvků“: prvky dostanou nová id, odkazy sedí', () => {
    const withAll = tpl(templateModel(house, { storeys: true, views: true, elements: true }));
    const p = projectFromTemplate(withAll, sequentialIds(9000), 'X');
    const old = new Set(Object.keys(house.elements));
    expect(Object.keys(p.elements)).toHaveLength(old.size);
    expect(Object.keys(p.elements).some((id) => old.has(id))).toBe(false);
    expect(errors(p)).toEqual([]);
  });

  it('budova a podlaží dostanou nová id, pohledy na ně dál ukazují; typy a styly si id nechají', () => {
    const old = new Set(Object.keys(house.storeys));
    expect(Object.keys(m.storeys).some((id) => old.has(id))).toBe(false);
    expect(Object.values(m.storeys).map((s) => s.name)).toEqual(
      Object.values(house.storeys).map((s) => s.name),
    );
    expect(Object.keys(m.wallTypes)).toEqual(Object.keys(house.wallTypes));
    expect(Object.keys(m.display.styles)).toEqual(Object.keys(house.display.styles));
    expect(errors(m)).toEqual([]);
  });
});

describe('revize 2026-12-24 RD-54: výkaz s výběrem podlaží, místností nebo skříní', () => {
  const schedule = Object.values(house.schedules)[0];
  const storeys = Object.values(house.storeys);
  const ground = storeys.find((s) => s.elevation === 0)?.id ?? '';
  const upper = storeys.find((s) => s.elevation > 0)?.id ?? '';
  const filter = { ...schedule?.filter, storeyIds: [ground, upper], roomIds: ['m1'], cabinetIds: ['s1'] };
  const source = { ...house, schedules: { x: { ...schedule, id: 'x', filter } } } as Template['project'];

  it('RD-54: šablona bez prvků nechá jen svoje podlaží a výběr místností a skříní zruší', () => {
    const all = templateModel(source).schedules['x']?.filter;
    expect(all?.storeyIds).toEqual([ground, upper]);
    const one = templateModel(source, { storeys: false, views: true, elements: false }).schedules['x']
      ?.filter;
    expect(one?.storeyIds).toEqual([ground]);
    expect(one?.roomIds ?? one?.cabinetIds).toBeUndefined();
  });

  it('RD-54: šablona s prvky výběr nechá beze změny', () => {
    const kept = templateModel(source, { storeys: true, views: true, elements: true });
    expect(kept.schedules).toBe(source.schedules);
  });

  it('zkouška vydání 2: šablona s prvky bez uložených pohledů – výkaz neukazuje na pohled, který v ní není', () => {
    const site = buildSample(findSample('situace-omezeni')!, sequentialIds());
    const of = (m: Model) => Object.values(m.schedules).filter((s) => s.filter.viewId);
    expect(of(site).length).toBeGreaterThan(0);
    const parts = { storeys: true, views: false, elements: true };
    expect(checkIntegrity(templateModel(site, parts))).toEqual(checkIntegrity(site));
    expect(of(templateModel(site, { ...parts, views: true }))).toEqual(of(site));
  });

  it('RD-54: převzetí nastavení do jiného projektu nepřenese výběr cizích podlaží, místností a skříní', () => {
    const target = createEmptyProject(sequentialIds(5), 'cíl');
    const f = packStandards(source, target).model.schedules['x']?.filter;
    expect(f?.roomIds ?? f?.cabinetIds).toBeUndefined();
    expect(f?.storeyIds).not.toContain(upper);
  });
});

describe('navrh-sablony-pohledy / část 4.2: vestavěné šablony vznikají z kódu', () => {
  it.each(builtinTemplates().map((b) => b.id))('%s je celistvá a bez prvků', (id) => {
    const b = builtinTemplate(id, sequentialIds());
    expect(b).not.toBeNull();
    if (!b) return;
    expect(errors(b.project)).toEqual([]);
    expect(summarizeTemplate(b.project).elements).toBe(0);
  });

  it('základní = createEmptyProject bez prvků, ukázková má víc podlaží a uložené pohledy', () => {
    const basic = builtinTemplate(BUILTIN_BASIC, sequentialIds());
    const empty = createEmptyProject(sequentialIds(), 'x');
    expect(basic?.project.display).toEqual(empty.display);
    const dum = builtinTemplate(BUILTIN_HOUSE, sequentialIds());
    const s = summarizeTemplate(dum?.project ?? empty);
    expect(s.storeys.length).toBeGreaterThan(1);
    expect(s.views).toBeGreaterThan(0);
    expect(builtinTemplate('neni', sequentialIds())).toBeNull();
  });
});
