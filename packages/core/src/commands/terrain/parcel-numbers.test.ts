// Posunutá čísla parcel v pohledech Situace zmizí s parcelami, které patřily terénu (úkol koordinátora k T2).
import { expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';

const GRID = { x0: -741_610, y0: -1_044_010, step: 10, cols: 3, rows: 3, elevations: Array(9).fill(250), fetched: '2026-12-25' }; // prettier-ignore
const GEOREF = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
const PARCEL = { number: '12/3', cadastre: 1, rings: [[[-741_605, -1_044_005], [-741_595, -1_044_005], [-741_595, -1_043_995]]] }; // prettier-ignore

function moved() {
  const f = fixture();
  f.run('terrain.create', { grid: GRID, georef: GEOREF, parcels: [PARCEL] });
  const [viewId] = f.run('situace.create', {});
  const parcelId = f.model.site!.parcels[0]!.id;
  f.run('situace.moveNumber', { viewId, parcelId, at: { x: 1000, y: 1000 } });
  const numbers = () => Object.keys(f.model.views[viewId!]!.sitePlan!.numbers);
  expect(numbers()).toEqual([parcelId]);
  return { f, numbers };
}

it.each([
  ['terrain.delete', {}],
  ['terrain.update', { parcels: [] }],
] as const)('navrh-situace S1 / čísla parcel: %s s parcelou smaže i její posunuté číslo', (name, params) => {
  const { f, numbers } = moved();
  f.run(name, params);
  expect(f.model.site?.parcels ?? []).toEqual([]);
  expect(numbers()).toEqual([]);
  f.editor.undo();
  expect(numbers()).toHaveLength(1);
});
