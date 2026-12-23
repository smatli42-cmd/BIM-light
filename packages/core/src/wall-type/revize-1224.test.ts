// Nálezy revize 2026-12-24 u typů a skladeb (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

describe('RV-80', () => {
  // Druhá proměnná vrstva: addLayer i create ji přijmou, updateLayer ji ostatním sejme („každý druh jen jednou“).

  const slopes = (layers: readonly { variable?: string }[]) =>
    layers.filter((l) => l.variable === 'slope').length;

  it('revize 12-24 RV-80: skladba má nejvýš jednu proměnnou vrstvu i po přidání vrstvy a založení typu', () => {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    const materialId = f.model.wallTypes[typeId]!.bands[0]!.layers[0]!.materialId;
    const layer = { materialId, thickness: 100, function: 'insulation', variable: 'slope' };
    f.run('wallType.updateLayer', { typeId, layerIndex: 0, variable: 'slope' });
    if (f.editor.execute('wallType.addLayer', { typeId, layer }).ok)
      expect.soft(slopes(f.model.wallTypes[typeId]!.bands[0]!.layers), 'wallType.addLayer').toBe(1);
    const made = f.editor.execute('wallType.create', { name: 'Dvě proměnné', layers: [layer, layer] });
    if (made.ok)
      expect.soft(slopes(f.model.wallTypes[made.created[0]!]!.bands[0]!.layers), 'wallType.create').toBe(1);
    for (const [cmd, types] of [
      ['slabType.addLayer', f.model.slabTypes],
      ['roofType.addLayer', f.model.roofTypes],
    ] as const) {
      const t = Object.values(types)[0]!;
      const ok = [1, 2].map(() => f.editor.execute(cmd, { typeId: t.id, layer }).ok);
      if (ok[1]) expect.soft(slopes(f.model.compositions[t.compositionId]!.layers), cmd).toBe(1);
    }
  });
});

describe('RV-103', () => {
  // Značka typu stěny vikýře.

  it('revize 12-24 RV-103: typ stěny vikýře dostane volnou značku, ne značku jiného typu', () => {
    const f = fixture();
    const first = Object.values(f.model.wallTypes).find((t) => t.mark === 'S1')!;
    f.run('wallType.delete', { typeId: first.id });
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      overhang: 500,
      refOffset: 1000,
    });
    f.run('dormer.create', { roofId, edge: 0, along: 6000 });
    const marks = Object.values(f.model.wallTypes).map((t) => t.mark);
    expect(marks.filter((m, i) => marks.indexOf(m) !== i)).toEqual([]);
  });
});
