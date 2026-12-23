// Úklid nepoužitých materiálů a jejich držitelé (docs/maketa-editor-typu-ostatni.md 2.10).
import { describe, expect, it } from 'vitest';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { materialHolders } from './holders.ts';
import { unusedMaterials } from './unused.ts';

/** Všechny texty v modelu mimo seznam materiálů, které jsou id materiálu. */
function mentioned(m: Model): Set<Id> {
  const { materials, ...rest } = m;
  const out = new Set<Id>();
  const walk = (x: unknown): void => {
    if (typeof x === 'string') {
      if (materials[x]) out.add(x);
    } else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  };
  walk(rest);
  return out;
}

const material = (f: Fixture, name: string) => {
  const hatchId = Object.values(f.model.materials)[0]?.hatchId;
  return f.run('material.create', { name, category: 'Dřevo', color: '#c8a070', hatchId })[0] as Id;
};

const roofWindows = () => buildSample(findSample('stresni-okna') as Sample, sequentialIds());

const P = 'maketa-editor-typu-ostatni / 2.10';

describe(`${P}: úklid nesmaže materiál, na který model odkazuje`, () => {
  it.each(['dum', 'kuchyn', 'presah-strechy', 'stresni-okna'])(`${P}: ukázka %s`, (key) => {
    const m = buildSample(findSample(key) as Sample, sequentialIds());
    const lost = [...mentioned(m)].filter((id) => !materialHolders(m, id).length);
    expect(lost.map((id) => m.materials[id]?.name)).toEqual([]);
    expect(unusedMaterials(m).filter((id) => mentioned(m).has(id))).toEqual([]);
  });

  it(`${P}: obložení střešního okna a krokve v přesahu drží svůj materiál a náhrada ho přepíše`, () => {
    const f = fixture();
    const [lining, rafter, other] = ['Obložení', 'Krokve', 'Náhrada'].map((n) => material(f, n)) as [
      Id,
      Id,
      Id,
    ];
    const window = Object.values(roofWindows().windowTypes).find((t) => t.roof);
    const roof = Object.values(f.model.roofTypes)[0];
    const c = f.model.compositions[roof?.compositionId ?? ''];
    if (!window?.roof || !c) throw new Error('projekt nemá typ okna nebo střechy');
    const roofPart = { ...window.roof, lining: { materialId: lining, thickness: 18 } };
    const m: Model = {
      ...f.model,
      windowTypes: { ...f.model.windowTypes, [window.id]: { ...window, roof: roofPart } },
      compositions: {
        ...f.model.compositions,
        [c.id]: { ...c, layers: c.layers.map((l) => ({ ...l, overhangMaterialId: rafter })) },
      },
    };
    expect(materialHolders(m, lining)).toEqual([{ part: 'windowTypes', id: window.id }]);
    expect(materialHolders(m, rafter)).toEqual([{ part: 'compositions', id: c.id }]);
    expect(unusedMaterials(m)).toContain(other);
    expect(unusedMaterials(m)).not.toContain(rafter);
  });

  it(`${P}: železobeton, který si překlad najde sám, úklid nechá`, () => {
    const base = roofWindows();
    const rc = Object.values(base.materials).find((x) => x.source?.itemId === 'reinforced-concrete');
    const w = Object.values(base.windowTypes).find((t) => !t.roof) ?? Object.values(base.windowTypes)[0];
    if (!rc || !w) throw new Error('projekt nemá železobeton nebo typ okna');
    const lintel = { on: true, height: 250, bearing: 150, materialId: null };
    const only = (l: typeof lintel): Model => ({
      ...base,
      compositions: {},
      wallTypes: {},
      elements: {},
      windowTypes: { [w.id]: { ...w, lintel: l } },
    });
    expect(unusedMaterials(only(lintel))).not.toContain(rc.id);
    expect(unusedMaterials(only({ ...lintel, on: false }))).toContain(rc.id);
  });
});
