// Šablony předmětů v Převzít nastavení (navrh-p2b-sablony 9, PS8): nová šablona přijde s parametrickým
// profilem, přepsání přepočítá kusy projektu, kreslený profil přijde i se svou kresbou (2026-12-28).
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

  it(`${P}: šablona s kresleným profilem přijde i s profilem a jeho kresbou`, () => {
    const src = project(1);
    const [tube] = src.run('profile.create', { template: 'tube-25' });
    src.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    src.run('profile.toDrawn', { profileId: tube });
    const t = project(2);
    const params = { source: templateFile(src), parts: { itemTemplates: true } };
    expect(preview(t, params).skipped).toEqual([]);
    t.run('project.applyStandards', params);
    expect(Object.values(t.model.itemTemplates).map((x) => x.name)).toEqual([tubeTable('x').name]);
    const [profile] = Object.values(t.model.profiles);
    const blockId = profile?.shape.kind === 'drawn' ? profile.shape.blockId : '';
    const drawing = Object.values(t.model.drafts).filter(
      (d) => d.owner.kind === 'block' && d.owner.blockId === blockId,
    );
    expect(drawing.length).toBe(Object.keys(src.model.drafts).length);
    expect(drawing.length).toBeGreaterThan(0);
    expect(errors(t.model)).toEqual([]);
  });

  it('fronta-nalezu-2 PS8-1: přepsaný profil přepočítá i stůl na podnoži, která ho používá', () => {
    const at = { x: '0', y: '0' };
    const base = (profileId: string) => ({
      ...{ name: 'Podnož z trubky', markPrefix: 'RM', function: 'hardware', params: [] },
      ...{ mounts: ['tableBase'], roles: [{ key: 'frame', label: 'Rám' }] },
      parts: [
        {
          ...at,
          id: 'n',
          name: 'Noha',
          role: 'frame',
          z: '0',
          shape: { kind: 'box' },
          dx: '40',
          dy: '40',
          dz: '500',
        },
        {
          ...{ ...at, id: 'p', name: 'Příčle', role: 'frame', z: '500' },
          shape: {
            ...{ kind: 'pathProfile', profileId },
            path: [
              { x: 0, y: 0, z: 0 },
              { x: 0, y: 600, z: 0 },
            ],
          },
        },
      ],
    });
    const src = project(1);
    const [wide] = src.run('profile.create', { template: 'tube-25' });
    src.run('profile.update', { profileId: wide, dims: { d: 85, t: 2 } });
    const t = project(2);
    const [tube] = t.run('profile.create', { template: 'tube-25' });
    const [tid] = t.run('itemTemplate.create', { definition: base(String(tube)) });
    const size = { width: 1800, depth: 800, height: 750, point: vec(0, 0), storeyId: t.storeyId };
    const [id] = t.run('cabinet.createTable', size);
    t.run('cabinet.setTable', { cabinetId: id, basePart: { template: tid } });
    const height = () => t.model.cabinets[id as Id]?.table?.height ?? 0;
    const was = height();
    t.run('project.applyStandards', {
      ...{ source: templateFile(src), parts: { profiles: true }, modes: { profiles: 'overwrite' } },
    });
    expect(t.model.profiles[tube as Id]?.shape).toMatchObject({ dims: { d: 85 } });
    expect(height()).toBeGreaterThan(was + 25);
  });
});
