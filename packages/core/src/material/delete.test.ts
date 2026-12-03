// Smazání materiálu (revize 13-1): „kde se materiál používá“ jde přes všechny typy – skladby, typy stěn,
// trámů, povrchů, schodišť, zábradlí i podbití přesahu střechy – a náhrada přepíše všechna tato místa.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { materialUsage } from './usage.ts';

const issues = (f: Fixture) => checkIntegrity(f.model).map((i) => i.message);
const ids = () => Object.keys(fixture().model.materials) as Id[];

describe('revize 13-1: smazání materiálu nenechá v typech odkaz do prázdna', () => {
  it('revize 13-1: materiál typu trámu se bez náhrady smazat nedá', () => {
    const f = fixture();
    const type = Object.values(f.model.beamTypes)[0];
    if (!type) throw new Error('projekt nemá typ trámu');
    expect(materialUsage(f.model, type.materialId).types).toBeGreaterThan(0);
    const r = f.editor.execute('material.delete', { materialId: type.materialId });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/zvol náhradu/);
    expect(issues(f)).toEqual([]);
  });

  it('revize 13-1: materiál podbití přesahu střechy se bez náhrady smazat nedá, náhrada ho přepíše', () => {
    const f = fixture();
    const hatchId = Object.values(f.model.materials)[0]?.hatchId;
    const make = (name: string) =>
      f.run('material.create', { name, category: 'Dřevo', color: '#c8a070', hatchId })[0] as Id;
    const [a, b] = [make('Palubky test'), make('Palubky náhrada')];
    const type = Object.values(f.model.roofTypes)[0];
    if (!type) throw new Error('projekt nemá typ střechy');
    f.run('roofType.setOverhang', {
      typeId: type.id,
      eave: { materialId: a, thickness: 20, placement: 'horizontal' },
    });
    expect(f.editor.execute('material.delete', { materialId: a }).ok).toBe(false);
    f.run('material.delete', { materialId: a, replacementId: b });
    expect(f.model.roofTypes[type.id]?.overhang?.eave?.materialId).toBe(b);
    expect(issues(f)).toEqual([]);
  });

  it('revize 13-1: žádný materiál projektu nejde smazat tak, aby po něm zůstal odkaz', () => {
    for (const materialId of ids()) {
      const f = fixture();
      const r = f.editor.execute('material.delete', { materialId });
      expect(r.ok, f.model.materials[materialId]?.name).toBe(materialUsage(f.model, materialId).types === 0);
      expect(issues(f)).toEqual([]);
    }
  });

  it('revize 13-1: náhrada přepíše materiál ve všech typech', () => {
    const all = ids();
    for (const materialId of all) {
      const f = fixture();
      const replacementId = all.find((id) => id !== materialId);
      f.run('material.delete', { materialId, replacementId });
      expect(f.model.materials[materialId]).toBeUndefined();
      expect(issues(f)).toEqual([]);
    }
  });
});
