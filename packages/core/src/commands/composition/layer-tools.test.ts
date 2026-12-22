import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const compOf = (f: Fixture, typeId: string) =>
  f.model.wallTypes[typeId]?.bands[0]?.compositionId ??
  (f.model.slabTypes[typeId] ?? f.model.roofTypes[typeId])!.compositionId;
const thick = (f: Fixture, id: string) => f.model.compositions[id]!.layers.map((l) => l.thickness);
const slabType = (f: Fixture, mark: string) =>
  Object.values(f.model.slabTypes).find((t) => t.mark === mark)!.id;

describe('maketa-editor-typu-ostatni / 2.1: nástroje vrstvy ve společném seznamu', () => {
  it('rozdělit: dvě vrstvy stejného materiálu, celková tloušťka stejná, kopie v typu stěny také', () => {
    const f = fixture();
    const t = f.type('Obvodová zateplená 465');
    const c = compOf(f, t);
    expect(thick(f, c)).toEqual([15, 300, 150]);
    f.run('composition.splitLayer', { compositionId: c, layerIndex: 2 });
    expect(thick(f, c)).toEqual([15, 300, 75, 75]);
    expect(f.model.wallTypes[t]!.bands[0]!.layers.map((l) => l.thickness)).toEqual([15, 300, 75, 75]);
    f.editor.undo();
    f.run('composition.splitLayer', { compositionId: c, layerIndex: 2, thickness: 100 });
    expect(thick(f, c)).toEqual([15, 300, 100, 50]);
  });

  it('rozdělit: díl silnější než vrstva a neznámá vrstva se odmítnou', () => {
    const f = fixture();
    const c = compOf(f, f.type('Zdivo 300'));
    for (const p of [{ layerIndex: 0, thickness: 300 }, { layerIndex: 5 }])
      expect(f.editor.execute('composition.splitLayer', { compositionId: c, ...p }).ok).toBe(false);
  });

  it('kopie a rozdělení spádové vrstvy: spádová zůstane jen jedna', () => {
    const f = fixture();
    const [t] = f.run('slabType.create', { template: 'flat-warm-tapered' });
    const c = compOf(f, t!);
    const slope = () => f.model.compositions[c]!.layers.map((l) => l.variable ?? '-');
    f.run('composition.copyLayer', { compositionId: c, layerIndex: 3 });
    expect(slope()).toEqual(['-', '-', '-', 'slope', '-', '-']);
    f.editor.undo();
    f.run('composition.splitLayer', { compositionId: c, layerIndex: 3 });
    expect(slope()).toEqual(['-', '-', '-', '-', 'slope', '-']);
  });

  it('skladba jen pro tento typ: další úprava už druhý typ nezmění; nesdílenou odmítne', () => {
    const f = fixture();
    const d1 = slabType(f, 'D1');
    const [copy] = f.run('slabType.duplicate', { typeId: d1, mark: 'D3' });
    expect(compOf(f, copy!)).toBe(compOf(f, d1));
    const [own] = f.run('composition.makeOwn', { typeId: copy! });
    expect(compOf(f, copy!)).toBe(own);
    f.run('slabType.updateLayer', { typeId: copy!, layerIndex: 1, thickness: 180 });
    expect([thick(f, compOf(f, d1))[1], thick(f, own!)[1]]).toEqual([250, 180]);
    expect(f.editor.execute('composition.makeOwn', { typeId: copy! }).ok).toBe(false);
  });

  it('skladba jen pro tento typ u stěny: jen její pás, vrstvy stejné', () => {
    const f = fixture();
    const a = f.type('Zdivo 300');
    const b = f.type('Příčka 125');
    f.run('wallType.setComposition', { typeId: b, compositionId: compOf(f, a) });
    f.run('composition.makeOwn', { typeId: b });
    expect(compOf(f, b)).not.toBe(compOf(f, a));
    f.run('wallType.updateLayer', { typeId: b, layerIndex: 0, thickness: 200 });
    expect(f.model.wallTypes[a]!.bands[0]!.layers[0]!.thickness).toBe(300);
  });
});
