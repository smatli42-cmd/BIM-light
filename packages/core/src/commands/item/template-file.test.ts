// Soubor šablony předmětu (navrh-p2b-sablony 9, PS8): export → import v jiném projektu, opakovaný import
// použije stávající šablonu, upravený soubor se ověří a chyba je česky s cestou; nic se nespouští.
import { describe, expect, it } from 'vitest';
import { errors, project, type Project } from '../../clipboard/testing.ts';
import { sequentialIds, type Id } from '../../ids/index.ts';
import { COFFEE_TABLE } from '../../item-template/example.ts';
import { templateFile } from '../../item-template/file.ts';
import { SCHEMA_VERSION } from '../../model/types.ts';
import { buildSample, findSample, type Sample } from '../../samples/index.ts';
import { tubeTable } from '../../samples/item-template-shapes.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'navrh-p2b-sablony / PS8';

interface Exported {
  fileName: string;
  file: { template: Record<string, unknown>; profiles: unknown[]; version: number };
}

function exported(def = COFFEE_TABLE, p: Project = project(1)): Exported {
  const [tid] = p.run('itemTemplate.create', { definition: def });
  return p.query<Exported>('itemTemplate.export', { templateId: tid });
}

const importError = (file: unknown): string => {
  const t = project(2);
  expect(() => t.run('itemTemplate.import', { file })).toThrow();
  try {
    t.run('itemTemplate.import', { file });
  } catch (e) {
    return (e as Error).message;
  }
  return '';
};

describe(`${P}: export a import šablony`, () => {
  it(`${P}: export → import v jiném projektu založí stejnou šablonu; text i objekt`, () => {
    const ex = exported();
    expect(ex.fileName).toBe(`${COFFEE_TABLE.name}.json`);
    const t = project(2);
    const [a] = t.run('itemTemplate.import', { file: JSON.stringify(ex.file) });
    expect(t.model.itemTemplates[a as Id]?.name).toBe(COFFEE_TABLE.name);
    const [b] = t.run('itemTemplate.import', { file: ex.file });
    expect(b).toBe(a);
    expect(Object.keys(t.model.itemTemplates)).toHaveLength(1);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: odkaz na profil, který v souboru není, je česká chyba (nenaváže se na cizí profil se stejným id)`, () => {
    const p = project(1);
    const [tube] = p.run('profile.create', { template: 'tube-25' });
    const ex = exported(tubeTable(String(tube)), p);
    const msg = importError({ ...ex.file, profiles: [] });
    expect(msg).toMatch(/odkazuje na profil .*, který v souboru není/);
  });

  it(`${P}: soubor nese parametrický profil; import ho založí, opakovaně použije`, () => {
    const p = project(1);
    const [tube] = p.run('profile.create', { template: 'tube-25' });
    const ex = exported(tubeTable(String(tube)), p);
    expect(ex.file.profiles).toHaveLength(1);
    const t = project(2);
    const [a] = t.run('itemTemplate.import', { file: ex.file });
    const names = Object.values(t.model.profiles).map((x) => x.name);
    expect(names).toContain(p.model.profiles[tube as Id]?.name);
    t.run('itemTemplate.import', {
      file: { ...ex.file, template: { ...ex.file.template, markPrefix: 'X' } },
    });
    expect(Object.keys(t.model.profiles)).toHaveLength(Object.keys(project(3).model.profiles).length + 1);
    expect(t.model.itemTemplates[a as Id]).toBeDefined();
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: shoda názvu s jiným obsahem = „Název (2)“`, () => {
    const ex = exported();
    const t = project(2);
    t.run('itemTemplate.create', { definition: { ...COFFEE_TABLE, markPrefix: 'KS' } });
    const [a] = t.run('itemTemplate.import', { file: ex.file });
    expect(t.model.itemTemplates[a as Id]?.name).toBe(`${COFFEE_TABLE.name} (2)`);
  });

  it(`${P}: šablona s kresleným profilem do souboru nejde (rada: schránka)`, () => {
    const p = project(1);
    const [tube] = p.run('profile.create', { template: 'tube-25' });
    const [tid] = p.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    p.run('profile.toDrawn', { profileId: tube });
    expect(() => p.query('itemTemplate.export', { templateId: tid })).toThrow(/kreslený profil.*schránkou/);
  });

  it(`${P}: import upraveného souboru s eval ve vzorci skončí českou chybou, nic nezaloží`, () => {
    const ex = exported();
    const bad = {
      ...ex.file,
      template: { ...ex.file.template, derived: [{ key: 'z_police', formula: 'eval("1")' }] },
    };
    const t = project(2);
    expect(() => t.run('itemTemplate.import', { file: bad })).toThrow(
      /derived\.z_police: neznámá funkce „eval“/,
    );
    expect(Object.keys(t.model.itemTemplates)).toHaveLength(0);
  });

  it(`${P}: jiný JSON, novější verze, neznámé pole a rozbitý text – česká hláška`, () => {
    const ex = exported();
    expect(importError({ type: 'FeatureCollection' })).toMatch(/není šablona předmětu BIM-light/);
    expect(importError({ ...ex.file, version: SCHEMA_VERSION + 1 })).toMatch(/novější verze programu/);
    expect(importError({ ...ex.file, script: 'x' })).toMatch(/script: neznámé pole/);
    expect(importError({ ...ex.file, template: { ...ex.file.template, onLoad: 'x' } })).toMatch(
      /template\.onLoad: neznámé pole šablony/,
    );
    expect(importError('{ nedokončený')).toMatch(/není čitelný JSON/);
  });
});

describe('revize 2026-12-30 / knihovna: šablona se sloučenými díly', () => {
  it('revize 2026-12-30 / knihovna: Křeslo ušák jde vyvézt a v jiném projektu načíst beze změny', () => {
    const from = buildSample(findSample('kreslo-usak') as Sample, sequentialIds());
    const template = Object.values(from.itemTemplates).find((t) => t.parts.some((p) => p.join));
    if (!template) throw new Error('ukázka nemá šablonu se sloučenými díly');
    const file = templateFile(template, from.profiles);
    if (!file.ok) throw new Error(file.error);
    const f = fixture();
    const [id = ''] = f.run('itemTemplate.import', { file: JSON.stringify(file.value) });
    expect({ ...f.model.itemTemplates[id], id: '' }).toEqual({ ...template, id: '' });
  });
});
