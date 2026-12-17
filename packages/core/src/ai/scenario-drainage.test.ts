// AI scénář (STAV-plocha-strecha P3, bod 8): „přidej úžlabí, přepad a zkontroluj odvodnění“ jen JSON
// voláními nástrojů – střecha na atice se spádovou vrstvou a jednou vpustí, typ vpusti, kontrola, přepad,
// úžlabí. Stejné příkazy volá info box a nástroje (myš).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Drainage {
  drains: { id: string; label: string; diameter: number }[];
  lines: { kind: string }[];
  scuppers: { wallId: string }[];
  valleys: { slope: number }[];
}

describe('AI scénář: vpusti, přepad a kontrola odvodnění (plocha-strecha P3)', () => {
  it('STAV-plocha-strecha P3 8: AI přidá úžlabí a přepad a zkontroluje odvodnění – stejně jako myš', () => {
    const c = start();
    const zdivo = must(
      c.ai.call<{ id: string; name: string }[]>('wallType.list').find((t) => t.name === 'Zdivo 300'),
    ).id;
    const [roofStorey] = c.ai.call<string[]>('storey.create', {
      name: 'Střecha',
      elevation: 3300,
      height: 1000,
    });
    const roof = must(roofStorey);
    const wallIds = c.ai.call<string[]>('wall.rectangle', {
      storeyId: roof,
      typeId: zdivo,
      a: { x: 0, y: 0 },
      b: { x: 12000, y: 8000 },
      height: { baseStoreyId: roof, baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    const base = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    ).id;
    const [typeId] = c.ai.call<string[]>('slabType.duplicate', {
      typeId: base,
      name: 'Střecha',
      ownComposition: true,
    });
    const eps = must(
      c.ai
        .call<{ id: string; name: string }[]>('material.list')
        .find((m) => m.name === 'Tepelná izolace EPS'),
    ).id;
    c.ai.call('slabType.addLayer', {
      typeId,
      layer: { materialId: eps, thickness: 120, function: 'insulation' },
    });
    c.ai.call('slabType.updateLayer', { typeId, layerIndex: 2, variable: 'slope' });
    const [slab] = c.ai.call<string[]>('slab.create', {
      storeyId: roof,
      typeId,
      walls: { wallIds },
      slabFunction: 'roof',
      topOffset: 380,
    });
    const slabId = must(slab);
    const [v1] = c.ai.call<string[]>('drainType.create', { name: 'V1', kind: 'heated', diameter: 125 });
    c.ai.call('drain.place', { slabId, points: [{ x: 4000, y: 4000 }], typeId: v1 });

    // Jedna vpusť bez přepadu → kontrola to hlásí.
    const before = c.ai.call<{ kind: string }[]>('roof.drainageCheck', { slabId });
    expect(before.map((i) => i.kind)).toEqual(['drainCount']);

    // Přepad do atiky (nejnižší místo podél západní stěny) a úžlabí od vpusti k severu.
    c.ai.call('scupper.place', { wallId: must(wallIds[3]) });
    c.ai.call('slab.addDrainageLine', {
      slabId,
      kind: 'valley',
      a: { x: 4000, y: 4000 },
      b: { x: 4000, y: 7500 },
      slope: 1,
    });
    expect(c.ai.call<unknown[]>('roof.drainageCheck', { slabId })).toEqual([]);
    const d = c.ai.call<Drainage>('slab.drainage', { slabId });
    expect(d.drains).toEqual([expect.objectContaining({ label: 'V1', diameter: 125 })]);
    expect(d.lines.map((l) => l.kind)).toEqual(['valley']);
    expect(d.scuppers).toEqual([expect.objectContaining({ wallId: wallIds[3] })]);
    expect(d.valleys.some((v) => v.slope === 1)).toBe(true);
    const types = c.ai.call<{ name: string; count: number }[]>('drainType.list');
    expect(types).toEqual([expect.objectContaining({ name: 'V1', count: 1 })]);
  });
});
