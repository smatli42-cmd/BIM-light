// Šablony předmětů v Převzít nastavení (navrh-p2b-sablony 9, PS8): nová šablona přijde s parametrickým
// profilem, přepsání přepočítá kusy projektu, šablona s kresleným profilem se přeskočí s důvodem.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import { tubeTable } from '../samples/item-template-shapes.ts';
import { errors, preview, previewItem, project, templateFile } from './testing.ts';

const P = 'navrh-p2b-sablony / PS8';

describe(`${P}: šablony předmětů ve standardech`, () => {
  it(`${P}: šablona s parametrickým profilem přijde i s profilem`, () => {
    const src = project(1);
    const [tube] = src.run('profile.create', { template: 'tube-25' });
    src.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    const t = project(2);
    const parts = { itemTemplates: true };
    const pre = preview(t, { source: templateFile(src), parts });
    expect(previewItem(pre, 'itemTemplates', tubeTable('x').name).action).toBe('add');
    t.run('project.applyStandards', { source: templateFile(src), parts });
    const tpl = Object.values(t.model.itemTemplates);
    expect(tpl.map((x) => x.name)).toEqual([tubeTable('x').name]);
    expect(Object.values(t.model.profiles).map((x) => x.name)).toContain(
      src.model.profiles[tube as Id]?.name,
    );
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: přepsání šablony přepočítá kusy projektu (výška 450 mimo nový rozsah → 600)`, () => {
    const src = project(1);
    const higher = COFFEE_TABLE.params.map((p) => (p.key === 'výška' ? { ...p, min: 600, default: 600 } : p));
    src.run('itemTemplate.create', { definition: { ...COFFEE_TABLE, params: higher } });
    const t = project(2);
    const [tid] = t.run('itemTemplate.create', { definition: COFFEE_TABLE });
    const [st] = t.run('item.place', {
      template: tid,
      storeyId: t.storeyId,
      point: vec(0, 0),
      params: { výška: 450 },
    });
    t.run('project.applyStandards', {
      source: templateFile(src),
      parts: { itemTemplates: true },
      modes: { itemTemplates: 'overwrite' },
    });
    expect(Object.keys(t.model.itemTemplates)).toEqual([tid]);
    expect(t.model.items[st as Id]?.params?.['výška']).toBe(600);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: šablona s kresleným profilem se přeskočí s důvodem, ostatní projdou`, () => {
    const src = project(1);
    const [tube] = src.run('profile.create', { template: 'tube-25' });
    src.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    src.run('profile.toDrawn', { profileId: tube });
    src.run('itemTemplate.create', { definition: COFFEE_TABLE });
    const t = project(2);
    const pre = preview(t, { source: templateFile(src), parts: { itemTemplates: true } });
    expect(pre.skipped).toEqual([
      { part: 'itemTemplates', name: tubeTable('x').name, reason: expect.stringMatching(/kreslený profil/) },
    ]);
    t.run('project.applyStandards', { source: templateFile(src), parts: { itemTemplates: true } });
    expect(Object.values(t.model.itemTemplates).map((x) => x.name)).toEqual([COFFEE_TABLE.name]);
    expect(errors(t.model)).toEqual([]);
  });
});
