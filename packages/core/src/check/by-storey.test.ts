// Kontrola modelu jen pro jedno podlaží (parametr storeyId, revize 12-29): podlaží dohromady dají totéž co celý
// model – nic se neztratí ani nepřidá. Hlídá filtr podlaží všech druhů kontrol najednou.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { parapetRoof } from '../parapet/recipe.ts';
import { modelCheck } from '../queries/check.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';

const sample = (key: string) => () => buildSample(findSample(key)!, sequentialIds());
const parapet = () => {
  const f = fixture();
  parapetRoof(f, 600);
  return f.model;
};

/** Dvě střešní okna blízko u sebe v podkroví. */
const windows = () => {
  const f = fixture();
  const [storeyId = ''] = f.run('storey.create', { name: 'Podkroví', elevation: 3000, height: 3000 });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 40, refOffset: 1000 },
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
  });
  for (const x of [4000, 4890])
    f.run('roofWindow.place', { roofId, point: vec(x, 2000), sill: 1800, template: 'stresni-kyvne-78x118' });
  return f.model;
};

/** Scéna a co v ní kontrola nejméně najde. */
const SCENES: readonly (readonly [string, () => Model, readonly string[]])[] = [
  ['dum', sample('dum'), ['drainCount', 'drainEdge', 'furnitureWall']],
  ['z10-kontrola', sample('z10-kontrola'), ['overlap', 'short', 'unconnected']],
  ['zaklady-kontrola', sample('zaklady-kontrola'), ['footingMissing', 'footingOffset', 'footingShallow']],
  ['teren-vykresy', sample('teren-vykresy'), ['terrainRt']],
  ['predmet', sample('predmet'), ['furnitureWall', 'seatingClash']],
  ['nízká atika', parapet, ['parapet']],
  ['střešní okna', windows, ['roofWindowGap']],
];

it.each(SCENES)('dotaz model.check: nálezy po podlažích dají celý model: %s', (_, build, kinds) => {
  const m = build();
  const texts = (storeyId?: string) =>
    modelCheck.run(m, storeyId ? { storeyId } : {}).map((i) => `${i.kind} ${i.wallIds.join()} ${i.message}`);
  const all = texts();
  for (const k of kinds)
    expect(
      all.some((t) => t.startsWith(`${k} `)),
      k,
    ).toBe(true);
  const per = Object.keys(m.storeys).map((id) => texts(id));
  expect(per.flat().sort()).toEqual([...all].sort());
  expect(per.some((x) => x.length === 0)).toBe(Object.keys(m.storeys).length > 1);
  // Nález patří podlaží, na které se ptáme (aspoň jeden z prvků nálezu na něm stojí).
  const at = (id: string) =>
    [m.elements, m.cabinets, m.items, m.footings, m.slabOpenings]
      .map((p) => (p as Record<string, { storeyId?: string }>)[id])
      .find(Boolean)?.storeyId;
  for (const storeyId of Object.keys(m.storeys))
    for (const i of modelCheck.run(m, { storeyId })) {
      const places = i.wallIds.map(at).filter(Boolean);
      if (places.length) expect(places, i.message).toContain(storeyId);
    }
});
