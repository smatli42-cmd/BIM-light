// Hromadné přidání a načtení materiálů (rozhodnutí uživatele 2026-12-08) a kontrola hodnot (fronta 13-2).
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const byName = (f: Fixture, name: string) => Object.values(f.model.materials).find((m) => m.name === name);
const fail = (f: Fixture, name: string, params: object) => {
  const r = f.editor.execute(name, params);
  if (r.ok) throw new Error(`${name} měl selhat`);
  return r.error.message;
};
const paint = (name: string, color = '#d9e4c8') => ({
  name,
  category: 'Omítky',
  color,
  hatchId: 'hatch.omitky',
});

describe('STAV-materialy / material.createMany: víc materiálů jedním krokem', () => {
  it('vytvoří všechny v pořadí, s fyzikálními vlastnostmi; jeden krok Zpět je vrátí všechny', () => {
    const f = fixture();
    const before = Object.keys(f.model.materials).length;
    const ids = f.run('material.createMany', {
      materials: [paint('Malba zelená'), { ...paint('Omítka tepelná'), lambda: 0.1, density: 400, mu: 5 }],
    });
    expect(ids).toHaveLength(2);
    expect(f.model.materials[ids[1] as string]).toMatchObject({
      lambda: 0.1,
      density: 400,
      heatCapacity: null,
    });
    expect(byName(f, 'Malba zelená')?.hatchPen).toBe(1);
    f.editor.undo();
    expect(Object.keys(f.model.materials)).toHaveLength(before);
  });

  it('stejný název v seznamu nebo v projektu: nevytvoří nic a řekne kterou položku', () => {
    const f = fixture();
    const before = f.model;
    expect(fail(f, 'material.createMany', { materials: [paint('A'), paint('A')] })).toMatch(
      /Položka 2 \(„A“\).*už v projektu je/,
    );
    expect(fail(f, 'material.createMany', { materials: [paint('B'), paint('Omítka')] })).toMatch(/Položka 2/);
    expect(f.model).toBe(before);
  });
});

describe('fronta 13-2: neplatná barva a vlastnosti mimo rozsah se neuloží', () => {
  it('barva musí být #rrggbb (create, update, createMany)', () => {
    const f = fixture();
    expect(fail(f, 'material.create', paint('X', 'zelená'))).toMatch(/color: neplatný tvar/);
    const id = byName(f, 'Omítka')?.id;
    expect(fail(f, 'material.update', { materialId: id, lineColor: '#12' })).toMatch(/lineColor/);
    expect(fail(f, 'material.createMany', { materials: [paint('Y', '#ggg000')] })).toMatch(/color/);
  });

  it('λ, ρ, c, μ: kladná čísla v rozsahu, null = neurčeno', () => {
    const f = fixture();
    const id = byName(f, 'Omítka')?.id;
    expect(fail(f, 'material.update', { materialId: id, lambda: 0 })).toMatch(/lambda/);
    expect(fail(f, 'material.update', { materialId: id, density: 30000 })).toMatch(/density/);
    f.run('material.update', { materialId: id, lambda: null, mu: 12 });
    expect(byName(f, 'Omítka')).toMatchObject({ lambda: null, mu: 12 });
  });
});

describe('STAV-materialy / material.load: načtení z knihoven (základ 21)', () => {
  it('načte materiál základní knihovny i knihovny úprav s odkazem na původ a kopií šrafy', () => {
    const f = fixture();
    const [white, gone] = [byName(f, 'Malba bílá')?.id, byName(f, 'Malba béžová')?.id];
    f.run('material.delete', { materialId: gone, replacementId: white });
    const [xps, beige] = f.run('material.load', { keys: ['insulation-xps', 'mat-cov-paint-beige'] });
    const a = f.model.materials[xps as string];
    expect(a).toMatchObject({ name: 'Tepelná izolace XPS', lambda: 0.034 });
    expect(a?.source).toEqual({ libraryId: 'bim-light-basic', itemId: 'insulation-xps', version: 1 });
    expect(f.model.display.hatches[a?.hatchId as string]).toBeTruthy();
    expect(f.model.materials[beige as string]?.source?.libraryId).toBe('bim-light-coverings');
    f.editor.undo();
    expect(byName(f, 'Tepelná izolace XPS')).toBeUndefined();
    expect(byName(f, 'Malba béžová')).toBeUndefined();
  });

  it('materiál, který projekt už má (původ nebo název), se odmítne; neznámý klíč neprojde schématem', () => {
    const f = fixture();
    expect(fail(f, 'material.load', { keys: ['concrete'] })).toMatch(/Beton prostý.*už v projektu je/);
    f.run('material.create', paint('Pórobeton'));
    expect(fail(f, 'material.load', { keys: ['aerated-concrete'] })).toMatch(/už v projektu je/);
    expect(fail(f, 'material.load', { keys: ['nic'] })).toMatch(/keys\[0\]/);
  });
});
