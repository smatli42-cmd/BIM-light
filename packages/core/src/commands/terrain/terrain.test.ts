import { describe, expect, it } from 'vitest';
import { terrainDelete } from './all.ts';
import { vec } from '../../geometry/index.ts';
import { parseProject, serializeProject } from '../../persistence/project-file.ts';
import { fixture } from '../../testing/fixture.ts';
import { heightAtLocal } from '../../terrain/height.ts';
import { templateModel } from '../../template/strip.ts';

const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
/** Rovina se spádem 10 % k západu: na východě výš, 11 × 11 bodů po 2 m kolem počátku stavby. */
const GRID = {
  x0: -741_610,
  y0: -1_044_010,
  step: 2,
  cols: 11,
  rows: 11,
  elevations: Array.from({ length: 121 }, (_, i) => 249 + 0.2 * (i % 11)),
  fetched: '2026-12-23',
};
const PARCEL = { number: '12/3', cadastre: 1, rings: [[[-741_605, -1_044_005], [-741_595, -1_044_005], [-741_595, -1_043_995]]] }; // prettier-ignore

const withTerrain = () => {
  const f = fixture();
  f.run('terrain.create', { grid: GRID, georef: GEOREF, parcels: [PARCEL] });
  return f;
};
const z = (f: ReturnType<typeof fixture>, x: number, y: number) =>
  heightAtLocal(f.model.site!.terrain!, f.model.project.georef, vec(x, y));

describe('navrh-teren T1a 7: jeden krok Zpět a změna ±0,000', () => {
  it('Zpět odebere terén i polohu jedním krokem', () => {
    const f = fixture();
    const before = f.model;
    f.run('terrain.create', { grid: GRID, georef: GEOREF, parcels: [PARCEL] });
    expect(f.model.site?.parcels).toHaveLength(1);
    f.editor.undo();
    expect(f.model).toBe(before);
  });

  it('±0,000 o 0,5 m výš: dům stojí, terén klesne o 0,5 m', () => {
    const f = withTerrain();
    const wall = f.line(vec(0, 0), vec(5000, 0));
    const [w, h] = [f.wall(wall), z(f, 0, 0) as number];
    expect(h).toBeCloseTo(0, 6);
    f.run('project.setGeoreference', { ...GEOREF, elevationBpv: 250.5 });
    expect(z(f, 0, 0)).toBeCloseTo(h - 500, 6);
    expect(f.wall(wall)).toEqual(w);
  });
});

describe('navrh-teren T1a: poloha a výška v bodě', () => {
  it('natočení stavby o 90°: osa Y míří na východ, tedy do svahu', () => {
    const f = withTerrain();
    expect(z(f, 4000, 0)).toBeCloseTo(400, 6);
    expect(z(f, 0, 4000)).toBeCloseTo(0, 6);
    f.run('project.setGeoreference', { ...GEOREF, rotationDeg: 90 });
    expect(z(f, 0, 4000)).toBeCloseTo(400, 6);
    expect(z(f, 4000, 0)).toBeCloseTo(0, 6);
  });

  it('dotaz terrain.heightAt: výška, nadmořská výška a spád; mimo terén null', () => {
    const f = withTerrain();
    const at = (x: number, y: number) => f.editor.query('terrain.heightAt', { point: { x, y } });
    expect(at(1000, 0)).toMatchObject({ ok: true, data: { z: 100, bpv: 250.1 } });
    expect(at(90_000, 0)).toMatchObject({ ok: true, data: { z: null, bpv: null, slopePercent: null } });
  });

  it('kde se podklady kryjí, platí pozdější; odebráním se vrátí dřívější', () => {
    const f = withTerrain();
    const small = { ...GRID, x0: -741_602, y0: -1_044_002, cols: 3, rows: 3, elevations: Array(9).fill(260) };
    const [id] = f.run('terrain.addSource', { grid: small });
    expect(z(f, 0, 0)).toBeCloseTo(10_000, 6);
    expect(z(f, 8000, 0)).toBeCloseTo(800, 6);
    f.run('terrain.removeSource', { sourceId: id });
    expect(z(f, 0, 0)).toBeCloseTo(0, 6);
  });
});

describe('navrh-teren T1a 3: terén zůstane v souboru', () => {
  it('uložení a otevření vrátí týž pozemek bez porušení celistvosti', () => {
    const f = withTerrain();
    const back = parseProject(serializeProject(f.model));
    expect(back).toMatchObject({ ok: true, issues: [] });
    expect(back.ok && back.model.site).toEqual(f.model.site);
  });

  it('poškozený terén v souboru se neotevře potichu', () => {
    const { model } = withTerrain();
    const t = model.site!.terrain!;
    const broken = [
      { parcels: 5 },
      { ...model.site, parcels: [{ rings: [[1]] }] },
      { ...model.site, terrain: { ...t, sources: [{ ...t.sources[0], heights: 'AAAA' }] } },
      { ...model.site, terrain: { ...t, sources: [{ ...t.sources[0], cols: 1e9 }] } },
      { ...model.site, images: [{ id: 'x', data: 'https://zlo.cz/x.jpg' }] },
    ];
    for (const site of broken) {
      const r = parseProject(JSON.stringify({ format: 'bim-light-project', ...model, site }));
      expect(r).toMatchObject({ ok: false, error: 'Soubor je poškozený (poškozená část „site“)' });
    }
  });

  it('šablona z projektu terén nenese', () => {
    expect('site' in templateModel(withTerrain().model)).toBe(false);
  });
});

describe('navrh-teren T1a 7: Odebrat terén bere jen to, co terénu patří', () => {
  const deleted = (extra: object) => {
    const f = fixture();
    f.run('terrain.create', { grid: GRID, georef: GEOREF });
    f.run('site.addUtility', { kind: 'water', points: [{ x: 0, y: 3000 }, { x: 4000, y: 3000 }] }); // prettier-ignore
    const model = { ...f.model, site: { ...f.model.site!, ...extra } };
    return { before: model.site, after: terrainDelete.run(model, {}, {} as never).model.site };
  };

  it('nakreslená přípojka zůstane i bez parcel a podkladů situace', () => {
    const { before, after } = deleted({});
    expect(after?.utilities).toEqual(before.utilities);
    expect(after).not.toHaveProperty('terrain');
  });

  it('pole, které příkaz nezná, zůstane také', () => {
    const { after } = deleted({ utilities: [], protections: [{ id: 'p' }] });
    expect(after).toHaveProperty('protections', [{ id: 'p' }]);
  });

  it('seznam ochran a omezení zůstane (situace S4)', () => {
    const f = fixture();
    f.run('terrain.create', { grid: GRID, georef: GEOREF });
    f.run('site.setLimits', {
      place: { label: 'pozemek 12/3', at: [-740_000, -1_045_000] },
      rows: [{ kind: 'flood', state: 'no', text: 'mimo', checked: '2026-12-25' }],
    });
    const before = f.model.site!.limits;
    f.run('terrain.delete', {});
    expect(f.model.site).not.toHaveProperty('terrain');
    expect(f.model.site?.limits).toEqual(before);
  });
});

describe('navrh-teren T1a 5: špatná data příkaz odmítne a nic nezmění', () => {
  it.each([
    ['mimo republiku', { ...GRID, x0: -300_000 }, /mimo Českou republiku/],
    ['daleko od stavby', { ...GRID, x0: -731_610 }, /10 km od stavby/],
    ['málo výšek', { ...GRID, elevations: [250] }, /Výšek je 1/],
    ['výška 9000 m', { ...GRID, elevations: GRID.elevations.map(() => 9000) }, /1700|rozdíl/],
    ['žádná výška', { ...GRID, elevations: GRID.elevations.map(() => null) }, /žádnou výšku/],
    [
      'moc bodů',
      { ...GRID, cols: 201, rows: 201, elevations: undefined, baseCm: 25_000, heights: 'AAAA' },
      /40000 bodů/,
    ],
  ])('%s', (_, grid, message) => {
    const f = fixture();
    const before = f.model;
    const r = f.editor.execute('terrain.create', JSON.parse(JSON.stringify({ grid, georef: GEOREF })));
    expect(r.ok ? '' : r.error.message).toMatch(message);
    expect(f.model).toBe(before);
  });

  it('bez polohy projektu, druhý terén a poslední podklad', () => {
    const f = fixture();
    const error = (name: string, params: unknown) => {
      const r = f.editor.execute(name, params);
      return r.ok ? '' : r.error.message;
    };
    expect(error('terrain.create', { grid: GRID })).toMatch(/nemá polohu/);
    f.run('terrain.create', { grid: GRID, georef: GEOREF });
    expect(error('terrain.create', { grid: GRID })).toMatch(/už v projektu je/);
    const sourceId = f.model.site!.terrain!.sources[0]!.id;
    expect(error('terrain.removeSource', { sourceId })).toMatch(/jen tento podklad/);
    f.run('terrain.delete', {});
    expect('site' in f.model).toBe(false);
    expect(error('terrain.delete', {})).toMatch(/není terén/);
  });

  it('Načíst znovu vymění výšky, id podkladu a parcely zůstanou', () => {
    const f = withTerrain();
    const { terrain, parcels } = f.model.site!;
    const sourceId = terrain!.sources[0]!.id;
    f.run('terrain.replaceSource', {
      sourceId,
      grid: { ...GRID, elevations: GRID.elevations.map((v) => v + 1) },
    });
    expect(f.model.site!.terrain!.sources[0]!.id).toBe(sourceId);
    expect(f.model.site!.parcels).toBe(parcels);
    expect(z(f, 0, 0)).toBeCloseTo(1000, 6);
  });
});
