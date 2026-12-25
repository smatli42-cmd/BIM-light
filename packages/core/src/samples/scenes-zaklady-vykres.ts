// Scéna „Základy: výkres základů“ (návrh základů Z4, docs/maketa-zaklady.md V1 a R1): založený dům se soklem, izolací
// základu a zemnicím páskem, popsaný půdorys základů a detail paty 1 : 20 na listu A2. Data vymyšlená, jen příkazy.
import type { Id } from '../ids/index.ts';
import { foundationHouse } from './foundation-house.ts';
import { pergola } from './scenes-zaklady.ts';
import type { Sample, SampleContext } from './types.ts';
import { footDetail } from './zaklady-detail.ts';
import { foundationSheet } from './zaklady-list.ts';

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
  // Vylité bednění se na výkrese šrafuje jako železobeton (legenda makety V1).
  const blocks = c.model.footingTypes[typeId ?? '']?.parts.find((p) => p.formwork);
  c.run('material.update', { materialId: blocks?.materialId, hatchId: 'hatch.beton-vyztuzeny' });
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

/** Podlaha 1.NP bez nosné vrstvy: EPS 100, anhydrit 45, vinyl 5 (maketa R1). */
function floor(c: SampleContext, wallIds: readonly Id[]): void {
  const layer = (name: string, thickness: number, fn: string) => ({
    ...{ materialId: material(c, name), thickness, function: fn },
  });
  const [typeId = ''] = c.run('slabType.create', {
    ...{ name: 'Podlaha P1', mark: 'P1', slabFunction: 'floor', loadBearing: false },
    layers: [
      layer('Tepelná izolace EPS', 100, 'insulation'),
      layer('Anhydrit', 45, 'core'),
      layer('Vinyl dub', 5, 'finish'),
    ],
  });
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId,
    topOffset: 0,
    walls: { wallIds, reference: 'face' },
  });
}

/** Prostupy PR1 a PR2 a vývody zemnicího pásku v rozích podle makety V1. */
function details(c: SampleContext, h: DrawnHouse): void {
  c.run('footing.addOpening', {
    ...{ footingId: h.north, at: 9775, width: 250, height: 250, bottom: -1150 },
    ...{ name: 'kanalizace DN 125', discipline: 'ZTI' },
  });
  c.run('footing.addOpening', {
    ...{ footingId: h.west, at: 7065, width: 300, height: 150, bottom: -700 },
    name: 'voda, elektro',
  });
  c.run('footing.setEarthOutlets', { footingId: h.south, at: [300, 11430] });
  c.run('footing.setEarthOutlets', { footingId: h.north, at: [11430] });
}

export const FOUNDATION_DRAWING: Sample = {
  key: 'zaklady-vykres',
  title: 'Základy: výkres základů a detail paty',
  description:
    'Založený dům s výkresem základů A2: popsaný půdorys 1 : 50, detail paty 1 : 20, výkaz a legenda. Otevři Obsah › ' +
    'Pohledy › Základy: v info boxu je Popsat základy, popisky a kóty jdou posunout, sklopený řez táhni podél pasu. ' +
    'Zemnicí pásek a izolaci základu má typ Z1 (Editor typů). List je v Obsah › Výkresy.',
  kind: 'scena',
  date: '2026-12-25',
  build(c) {
    const h = drawnHouse(c);
    const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    const walls = Object.values(c.model.elements).filter((e) => e.category === 'wall');
    floor(
      c,
      walls.slice(0, 4).map((w) => w.id),
    );
    pergola(c);
    details(c, h);
    const sectionId = footDetail(c, style?.id ?? '');
    c.run('foundation.annotate', { storeyId: c.storeyId });
    const plan = Object.values(c.model.views).find((v) => v.kind === 'foundation');
    foundationSheet(c, plan?.id ?? '', sectionId);
  },
};
