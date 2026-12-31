// Revize přenosu 2026-12-30: převzetí změn šablony nesmí přepsat, co si projekt změnil sám – ani když je to jen
// závislost vybrané položky – a dotaz na změny vrací výběr i režim, který změny typů a knihovny opravdu převezme.
import { describe, expect, it } from 'vitest';
import { displayId, errors, fromTemplate, project, templateFile } from './testing.ts';

interface Status {
  changes: { part: string; id: string; name: string; state: string }[];
  update: Record<string, string[]>;
  modes: Record<string, string>;
}

describe('navrh-sablony-pohledy / část 5.3: revize 2026-12-30', () => {
  it('navrh-sablony-pohledy / část 5.3: styl změněný v šabloně nepřepíše kombinaci vrstev, kterou si projekt upravil', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const styleId = displayId(p.model, 'styles', 'Projekt');
    const combo = p.model.display.styles[styleId]?.layerCombinationId ?? '';
    const layerId = Object.keys(p.model.display.layers)[0] ?? '';
    p.run('layerCombination.setStates', {
      combinationId: combo,
      states: { [layerId]: { visible: false } },
    });
    const own = p.model.display.layerCombinations[combo];
    tpl.run('style.setHatchScale', { styleId: displayId(tpl.model, 'styles', 'Projekt'), hatchScale: 2 });
    const v2 = templateFile(tpl, 'TPL', 2);
    const s = p.query<Status>('project.templateStatus', { template: v2 });
    expect(s.update).toEqual({ styles: [styleId] });
    p.run('project.applyStandards', { source: v2, parts: s.update, modes: s.modes });
    expect(p.model.display.styles[styleId]?.hatchScale).toBe(2);
    expect(p.model.display.layerCombinations[combo]).toBe(own);
    // Vybraná výslovně se přepíše.
    p.run('project.applyStandards', { source: v2, parts: { layerCombinations: [combo] } });
    expect(p.model.display.layerCombinations[combo]).not.toEqual(own);
  });

  it('navrh-sablony-pohledy / část 5.3: změnu materiálu a typu v šabloně převezme výběr update s režimem modes beze zbytku', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const [changed, kept] = Object.keys(p.model.materials) as [string, string];
    tpl.run('material.update', { materialId: changed, name: 'Beton šablony' });
    tpl.run('material.update', { materialId: kept, name: 'Jméno ze šablony' });
    p.run('material.update', { materialId: kept, name: 'Moje jméno' });
    const v2 = templateFile(tpl, 'TPL', 2);
    const s = p.query<Status>('project.templateStatus', { template: v2 });
    expect(s.modes).toMatchObject({ materials: 'overwrite' });
    p.run('project.applyStandards', { source: v2, parts: s.update, modes: s.modes });
    expect(p.model.materials[changed]?.name).toBe('Beton šablony');
    expect(p.model.materials[kept]?.name).toBe('Moje jméno');
    const after = p.query<Status>('project.templateStatus', { template: v2 });
    expect(after.update).toEqual({});
    expect(after.changes.map((c) => c.state)).toEqual(['both-changed']);
    expect(errors(p.model)).toEqual([]);
  });

  it('návrhy 12-30 / B5: závislost nového typu nepřepíše vlastní materiál projektu stejného názvu', () => {
    const tpl = project(1);
    const p = fromTemplate(templateFile(tpl), 2);
    const [changed = ''] = Object.keys(p.model.materials);
    const add = (x: typeof p, category: string) => {
      const hatchId = Object.values(x.model.materials)[0]?.hatchId;
      return x.run('material.create', {
        name: 'Tepelná omítka',
        color: '#cccccc',
        category,
        hatchId,
      })[0] as string;
    };
    const own = add(p, 'Omítky');
    const theirs = add(tpl, 'Izolace');
    const layers = [{ materialId: theirs, thickness: 100, function: 'core' }];
    tpl.run('wallType.create', { name: 'Nová stěna', layers });
    tpl.run('material.update', { materialId: changed, name: 'Beton šablony' });
    const v2 = templateFile(tpl, 'TPL', 2);
    const s = p.query<Status>('project.templateStatus', { template: v2 });
    expect(s.modes).toMatchObject({ materials: 'overwrite' });
    const before = p.model.materials[own];
    p.run('project.applyStandards', { source: v2, parts: s.update, modes: s.modes });
    expect(p.model.materials[own]).toBe(before);
    expect(Object.values(p.model.wallTypes).some((t) => t.name === 'Nová stěna')).toBe(true);
    expect(errors(p.model)).toEqual([]);
  });
});
