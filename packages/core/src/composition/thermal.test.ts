import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { thermalOf, thermalPlaceOf, typeLayers } from './thermal.ts';

const L = (materialId: string, thickness: number, fn: 'core' | 'insulation' | 'finish' = 'finish') =>
  ({ materialId, thickness, function: fn, extendTop: 0, extendBottom: 0 }) as const;

describe('maketa-editor-typu-ostatni / 2.1 Tepelná technika: orientační U jen z dat materiálů', () => {
  const f = fixture();
  const mats = f.model.materials;
  const idOf = (key: string) => Object.values(mats).find((m) => m.source?.itemId === key)!.id;

  it('obvodová stěna: U = 1 / (0,13 + Σ d/λ + 0,04), nic nechybí', () => {
    const t = f.type('Obvodová zateplená 465');
    const layers = typeLayers(f.model, t);
    const r = layers.reduce((s, l) => s + l.thickness / 1000 / mats[l.materialId]!.lambda!, 0.17);
    const res = thermalOf(layers, mats, thermalPlaceOf(f.model, t)!);
    expect(res.u).toBeCloseTo(1 / r, 9);
    expect([res.rsi, res.rse, res.missing]).toEqual([0.13, 0.04, []]);
    expect(res.mass).toBeGreaterThan(100);
  });

  it('chybějící λ: vrstva se nezapočte a řekne se která; bez jediné λ je U prázdné', () => {
    const eps = idOf('insulation-eps');
    const none = { ...mats, x: { ...mats[eps]!, id: 'x', lambda: null } };
    const res = thermalOf([L(eps, 100), L('x', 50)], none, 'floor');
    expect(res.missing).toEqual([1]);
    expect(res.u).toBeCloseTo(1 / (0.34 + 0.1 / mats[eps]!.lambda!), 9);
    expect(thermalOf([L('x', 50)], none, 'floor').u).toBeNull();
  });

  it('plošná hmotnost = Σ tloušťka × objemová hmotnost; chybí-li u jediné vrstvy, hmotnost je prázdná', () => {
    const eps = idOf('insulation-eps');
    const own = {
      ...{
        heavy: { ...mats[eps]!, id: 'heavy', density: 2000 },
        light: { ...mats[eps]!, id: 'light', density: 20 },
      },
      none: { ...mats[eps]!, id: 'none', density: null },
    };
    expect(thermalOf([L('heavy', 300), L('light', 150)], own, 'floor').mass).toBeCloseTo(603, 9);
    for (const order of [['heavy', 'none'], ['none', 'heavy']]) // prettier-ignore
      expect(thermalOf(order.map((id) => L(id, 100)), own, 'floor').mass).toBeNull(); // prettier-ignore
  });

  it('stěna s více pásy: bez určení pásu se počítá horní (hlavní), jako v editoru', () => {
    const t = Object.values(f.model.wallTypes).find((x) => x.bands[0]!.layers.length > 1)!;
    const low = { ...t.bands[0]!, layers: t.bands[0]!.layers.slice(0, 1) };
    const m = { ...f.model, wallTypes: { [t.id]: { ...t, bands: [low, t.bands[0]!] } } };
    expect(typeLayers(m, t.id)).toBe(t.bands[0]!.layers);
    expect(typeLayers(m, t.id, 0)).toBe(low.layers);
  });

  it('šikmá střecha: vrstvy nad pojistnou hydroizolací (větraná mezera) se nezapočtou ani nechybí', () => {
    const t = Object.values(f.model.roofTypes).find((x) => x.mark === 'R1')!;
    const res = thermalOf(typeLayers(f.model, t.id), mats, 'roof');
    expect(res.layers.map((l) => l.ventilated)).toEqual([false, false, false, false, true, true, true]);
    expect(res.missing.every((i) => i <= 3)).toBe(true);
  });

  it('obrácená plochá střecha: izolace nad hydroizolací se započte', () => {
    const [t] = f.run('slabType.create', { template: 'flat-inverted' });
    expect(thermalPlaceOf(f.model, t!)).toBe('flat-roof');
    const res = thermalOf(typeLayers(f.model, t!), f.model.materials, 'flat-roof');
    expect(res.layers.every((l) => !l.ventilated)).toBe(true);
    expect(res.u).toBeLessThan(0.3);
  });
});
