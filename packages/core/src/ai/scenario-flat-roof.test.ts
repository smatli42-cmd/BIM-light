// AI scénář (STAV-plocha-strecha P1, bod 7): „vyspáduj střechu na 2 % ke dvěma vpustem“ jen JSON voláními
// nástrojů – typ s ploché střechy se spádovou vrstvou, deska s funkcí Střecha, dvě vpusti, kontrola dotazem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Drainage {
  problem: string | null;
  drains: { id: string }[];
  lowest: number;
  highest: number;
  ridges: unknown[];
  arrows: { slope: number }[];
  volume: number;
}

describe('AI scénář: plochá střecha se spádem ke dvěma vpustem (plocha-strecha P1)', () => {
  it('STAV-plocha-strecha P1 7: AI vyspáduje střechu na 2 % ke dvěma vpustem – stejně jako myš', () => {
    const c = start();
    const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    const base = must(types.find((t) => t.name === 'ŽB strop 250')).id;
    const [typeId] = c.ai.call<string[]>('slabType.duplicate', {
      typeId: base,
      name: 'Plochá střecha',
      ownComposition: true,
    });
    const mats = c.ai.call<{ id: string; name: string }[]>('material.list');
    const eps = must(mats.find((m) => m.name === 'Tepelná izolace EPS')).id;
    c.ai.call('slabType.addLayer', {
      typeId,
      layer: { materialId: eps, thickness: 120, function: 'insulation' },
    });
    // Spádová vrstva = nejvyšší vrstva (EPS); typ desky odspodu omítka, ŽB, EPS.
    c.ai.call('slabType.updateLayer', { typeId, layerIndex: 2, variable: 'slope' });
    const [slabId] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      slabFunction: 'roof',
      topOffset: 3000,
    });
    const id = must(slabId);
    c.ai.call('drain.place', {
      slabId: id,
      points: [
        { x: 3000, y: 4000 },
        { x: 9000, y: 4000 },
      ],
    });
    c.ai.call('slab.setDrainage', { slabIds: [id], mode: 'drains', slope: 2 });
    const d = c.ai.call<Drainage>('slab.drainage', { slabId: id });
    expect(d.problem).toBeNull();
    expect(d.drains).toHaveLength(2);
    expect(d.ridges).toHaveLength(1);
    expect(d.arrows.every((a) => a.slope === 2)).toBe(true);
    // Nejvyšší bod: roh desky, 3 000 mm „čtvercově“ od vpusti v ose x, 4 000 v ose y → 2 % × 4 000 = 80.
    expect(d.highest - d.lowest).toBeCloseTo(80);
    // Posun vpusti a smazání – dotaz se přepočítá.
    c.ai.call('drain.delete', { drainIds: [must(d.drains[1]).id] });
    const one = c.ai.call<Drainage>('slab.drainage', { slabId: id });
    expect(one.ridges).toHaveLength(0);
    expect(one.highest - one.lowest).toBeCloseTo(2 * 90);
  });
});
