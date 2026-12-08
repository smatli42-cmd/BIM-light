// Návrh šablon a pohledů 2 (SP1), nálezy kontroly rozdílu: smazání stylu přesune všechny druhy pohledů,
// volba „nemazat kombinace“, kombinace přepisů použitá pohledem zůstane, fáze nejde dát jako kombinaci
// přepisů, balíček zobrazení drží pořadí stylů a odmítne odkaz na neexistující fázi.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { mergeDisplay } from '../../style/package-merge.ts';
import { exportDisplayPackage, parseDisplayPackage } from '../../style/package.ts';
import { orderedStyles } from '../../style/sets.ts';
import { fixture } from '../../testing/fixture.ts';

const K = 'navrh-sablony-pohledy';
const phaseOf = (f: ReturnType<typeof fixture>) =>
  Object.values(f.model.display.overrideCombinations).find((c) => c.phase)!;

describe(`${K} / část 2.2: smazání stylu – všechny druhy pohledů a kombinace`, () => {
  it(`${K} / část 2.2: řez i 3D pohled přejdou na náhradní styl`, () => {
    const f = fixture();
    const [id] = f.run('style.duplicate', { styleId: f.style('Projekt'), name: 'Pro statika' });
    const [sec] = f.run('section.create', { start: { x: 0, y: -1000 }, end: { x: 0, y: 5000 } });
    f.run('section.update', { sectionId: sec, styleId: id });
    const v3 = Object.keys(f.model.views3d)[0]!;
    f.run('view3d.setStyle', { viewId: v3, styleId: id });
    f.run('style.delete', { styleId: id, replaceWith: f.style('Studie') });
    expect(f.model.sections[sec as string]?.styleId).toBe(f.style('Studie'));
    expect(f.model.views3d[v3]?.styleId).toBe(f.style('Studie'));
  });

  it(`${K} / část 2.2: purgeCombinations false kombinace nechá; kombinaci přepisů v pohledu nesmaže`, () => {
    const f = fixture();
    const [a, lcA] = f.run('style.duplicate', { styleId: f.style('Projekt'), name: 'A' });
    f.run('style.delete', { styleId: a, replaceWith: f.style('Projekt'), purgeCombinations: false });
    expect(f.model.display.layerCombinations[lcA as string]).toBeDefined();
    const [b, , ocB] = f.run('style.duplicate', { styleId: f.style('Projekt'), name: 'B' });
    f.run('view.setOverrideCombination', { viewId: f.viewId, combinationId: ocB });
    f.run('style.delete', { styleId: b, replaceWith: f.style('Projekt') });
    expect(f.model.display.overrideCombinations[ocB as string]).toBeDefined();
  });
});

describe(`${K} / část 2.1: kontroly vlastností a balíčku`, () => {
  it(`${K} / část 2.1: předvolba fáze není kombinace přepisů stylu`, () => {
    const f = fixture();
    const phase = phaseOf(f);
    expect(() =>
      f.run('style.setOptions', { styleId: f.style('Studie'), overrideCombinationId: phase.id }),
    ).toThrow(/fáze/);
  });

  it(`${K} / část 2.1: import balíčku – nahrazený styl drží pořadí, nový jde na konec`, () => {
    const f = fixture();
    f.run('style.setOptions', { styleId: f.style('Elektro'), order: 0 });
    const src = fixture();
    src.run('style.create', { name: 'Pro statika', preset: 'project' });
    const parsed = parseDisplayPackage(exportDisplayPackage(src.model.display));
    if (!parsed.ok) throw new Error('balíček');
    const merged = mergeDisplay(f.model.display, parsed.settings, 'replace', sequentialIds(9000));
    expect(orderedStyles(merged).map((s) => s.name)).toEqual(['Elektro', 'Studie', 'Projekt', 'Pro statika']);
  });

  it(`${K} / část 2.1: balíček se stylem s neexistující fází se odmítne`, () => {
    const f = fixture();
    const d = f.model.display;
    const id = f.style('Studie');
    const bad = { ...d, styles: { ...d.styles, [id]: { ...d.styles[id]!, phaseFilterId: 'nic' } } };
    const r = parseDisplayPackage(exportDisplayPackage(bad));
    expect(r.ok).toBe(false);
  });
});
