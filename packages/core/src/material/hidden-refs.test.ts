// Materiál a profil, které prvek drží uvnitř (sklo dvířek, profil stolu a šatní tyče, materiál krokví v přesahu,
// obložení střešního okna): kontrola celistvosti je zná, vyčištění a mazání je nechá a kopie do jiného
// projektu je přinese s sebou (revize 2026-12-24 RD-69, RD-70).
import { describe, expect, it } from 'vitest';
import { errors, pack, project, type Project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';

const R = 'revize 2026-12-24 RD-69';
const BOX = { point: { x: 0, y: 0 }, width: 600, height: 720, depth: 560 };

function glazed(p: Project) {
  const [id = ''] = p.run('cabinet.create', { storeyId: p.storeyId, ...BOX });
  p.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  p.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'frame', glass: 'smoked' });
  return id;
}
const glassOf = (p: Project, id: Id) => {
  const s = p.model.cabinets[id]?.spaces;
  return (s?.kind === 'panel' && s.glazing?.materialId) || '';
};
function table(p: Project) {
  const size = { width: 1600, depth: 800, height: 750 };
  const at = { storeyId: p.storeyId, point: { x: 0, y: 0 } };
  return p.run('cabinet.createTable', { ...at, ...size, base: 'frame', template: 'rhs-40x40' })[0] ?? '';
}

describe(`${R}: sklo dvířek a profil stolu`, () => {
  it(`${R}: Vyčistit nepoužité materiály nechá sklo dvířek, smazání chce náhradu`, () => {
    const p = project(1);
    const id = glazed(p);
    const glass = glassOf(p, id);
    expect(p.model.materials[glass]).toBeDefined();
    p.run('material.purgeUnused', {});
    expect(p.model.materials[glass]).toBeDefined();
    expect(() => p.run('material.delete', { materialId: glass })).toThrow(/náhradu/);
    const other = Object.keys(p.model.materials).find((x) => x !== glass);
    p.run('material.delete', { materialId: glass, replacementId: other });
    expect(glassOf(p, id)).toBe(other);
    expect(errors(p.model)).toEqual([]);
  });

  it(`${R}: skříň se sklem do jiného projektu přinese materiál skla`, () => {
    const p = project(1);
    const pkg = pack(p, { ids: [glazed(p)] });
    const t = project(2);
    const [copy = ''] = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    expect(t.model.materials[glassOf(t, copy)]?.name).toBe(
      p.model.materials[glassOf(p, Object.keys(p.model.cabinets)[0] ?? '')]?.name,
    );
    expect(errors(t.model)).toEqual([]);
  });

  it(`${R}: profil rámu stolu smazat nejde a do jiného projektu jde se stolem`, () => {
    const p = project(1);
    const id = table(p);
    const profileId = p.model.cabinets[id]?.table?.profileId ?? '';
    expect(p.model.profiles[profileId]).toBeDefined();
    expect(() => p.run('profile.delete', { profileId })).toThrow(/nejde smazat/);
    const t = project(2);
    const [copy = ''] = t.run('clipboard.paste', { package: pack(p, { ids: [id] }), storeyId: t.storeyId });
    expect(t.model.profiles[t.model.cabinets[copy]?.table?.profileId ?? '']).toBeDefined();
    expect(errors(t.model)).toEqual([]);
  });
});

describe('revize 2026-12-24 RD-70: materiál krokví v přesahu a obložení střešního okna', () => {
  it('RD-70: střecha se střešním oknem do jiného projektu přinese oba materiály', () => {
    const p = project(1);
    const mat = (name: string) =>
      p.run('material.create', { name, category: 'Dřevo', color: '#aa7744', hatchId: 'hatch.drevo' })[0] ??
      '';
    const [rafters, lining] = [mat('Dub krokve'), mat('Cedr obložení')];
    const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
    const typeId = Object.values(p.model.roofTypes)[0]?.id ?? '';
    const params = { storeyId: p.storeyId, typeId, rect, shape: 'gable', slope: 40 };
    const [roofId = ''] = p.run('roof.create', params);
    p.run('roofType.setLayerOverhang', { typeId, layerIndex: 0, overhang: 'rafters', materialId: rafters });
    const at = { point: { x: 3000, y: 2000 }, template: 'stresni-kyvne-78x118', sill: 1000 };
    const [win = ''] = p.run('roofWindow.place', { roofId, ...at });
    const winType = p.model.slabOpenings[win]?.fill?.typeId;
    p.run('windowType.update', { typeId: winType, roof: { lining: { materialId: lining } } });
    const t = project(2);
    t.run('clipboard.paste', { package: pack(p, { ids: [roofId, win] }), storeyId: t.storeyId });
    const names = Object.values(t.model.materials).map((m) => m.name);
    expect(names).toEqual(expect.arrayContaining(['Dub krokve', 'Cedr obložení']));
    expect(errors(t.model)).toEqual([]);
  });
});

describe('revize 2026-12-24 RD-70: profil šatní tyče', () => {
  it('RD-70: skříň s tyčí z profilu ho do jiného projektu přinese', () => {
    const p = project(1);
    const [id = ''] = p.run('cabinet.create', { storeyId: p.storeyId, ...BOX, height: 2000 });
    const [profileId = ''] = p.run('profile.create', { template: 'rhs-40x40' });
    const rails = [{ kind: 'fixed', floor: 1700, profileId }];
    p.run('cabinet.setRails', { cabinetId: id, path: [], rails });
    const t = project(2);
    const [copy = ''] = t.run('clipboard.paste', { package: pack(p, { ids: [id] }), storeyId: t.storeyId });
    const s = t.model.cabinets[copy]?.spaces;
    const used = (s?.kind === 'panel' && s.rails?.[0]?.profile?.id) || '';
    expect(t.model.profiles[used]?.name).toBe(p.model.profiles[profileId]?.name);
    expect(errors(t.model)).toEqual([]);
  });
});
