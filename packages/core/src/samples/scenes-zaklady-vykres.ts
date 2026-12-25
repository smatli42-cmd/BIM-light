// Scéna „Základy: výkres základů“ (návrh základů Z4, docs/maketa-zaklady.md V1 a R1): založený dům se soklem, izolací
// základu a zemnicím páskem, popsaný půdorys základů a detail paty 1 : 20 na listu A2. Data vymyšlená, jen příkazy.
import type { Id } from '../ids/index.ts';
import { foundationHouse } from './foundation-house.ts';
import { pergola } from './scenes-zaklady.ts';
import type { SampleContext } from './types.ts';

const material = (c: SampleContext, name: string): Id =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id ?? '';

/** Sokl: XPS 120 a hydroizolace vytažená na zdivo, ve výškovém pásu stěny. */
function plinth(c: SampleContext, typeId: Id): void {
  c.run('wallType.addBand', { typeId, height: 150 });
  const band = { typeId, bandIndex: 0 };
  c.run('wallType.updateLayer', {
    ...{ ...band, layerIndex: 2, thickness: 120 },
    materialId: material(c, 'Tepelná izolace XPS'),
  });
  c.run('wallType.addLayer', {
    ...{ ...band, index: 2 },
    layer: { materialId: material(c, 'Hydroizolace asfaltová'), thickness: 4, function: 'finish' },
  });
}

/** Deska ZD1: stěny stojí na její hydroizolaci, beton končí na vnějším líci zdiva. */
function baseSlab(c: SampleContext, wallIds: readonly Id[]): void {
  const [typeId = ''] = c.run('slabType.create', {
    ...{ name: 'Základová deska 150', mark: 'ZD1', slabFunction: 'base', loadBearing: true },
    layers: [
      { materialId: material(c, 'Štěrk'), thickness: 150, function: 'finish' },
      { materialId: material(c, 'Železobeton'), thickness: 150, function: 'core' },
      { materialId: material(c, 'Hydroizolace asfaltová'), thickness: 4, function: 'finish' },
    ],
  });
  c.run('slab.create', {
    ...{ storeyId: c.storeyId, typeId, topOffset: -146 },
    walls: { wallIds, reference: 'outerCore' },
  });
}

export interface DrawnHouse {
  readonly west: Id;
  readonly north: Id;
  readonly east: Id;
  readonly south: Id;
  readonly middle: Id;
}

/** Dům založený na pasech Z1 se zemnicím páskem, izolací základu a prostupy podle makety V1. */
export function drawnHouse(c: SampleContext): DrawnHouse {
  c.run('material.load', { keys: ['insulation-xps', 'bitumen-membrane'] });
  const { outer, middle } = foundationHouse(c);
  const [north = '', east = '', south = '', west = ''] = outer;
  const wall = c.model.elements[north];
  if (wall?.category === 'wall') plinth(c, wall.typeId);
  c.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300, slab: false });
  baseSlab(c, outer);
  const under = new Map(
    Object.values(c.model.relations).flatMap((r) =>
      r.kind === 'foundation' ? [[r.hostId, r.footingId]] : [],
    ),
  );
  const of = (id: Id) => under.get(id) ?? '';
  const house = { north: of(north), east: of(east), south: of(south), west: of(west), middle: of(middle) };
  const typeId = c.model.footings[house.north]?.typeId;
  c.run('footingType.update', {
    typeId,
    earthStrip: {},
    cover: [
      { materialId: material(c, 'Hydroizolace asfaltová'), thickness: 4 },
      { materialId: material(c, 'Tepelná izolace XPS'), thickness: 120 },
    ],
  });
  return house;
}

export function drawnSample(c: SampleContext): DrawnHouse {
  const h = drawnHouse(c);
  pergola(c);
  c.run('foundation.annotate', { storeyId: c.storeyId });
  return h;
}
