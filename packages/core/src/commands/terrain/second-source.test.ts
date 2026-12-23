// Revize 2026-12-24 RS-5: parcely stažené k druhému podkladu terénu nesmažou parcely kolem prvního.
import { expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';

const grid = (x0: number) => ({ x0, y0: -1_044_050, step: 50, cols: 3, rows: 3, elevations: Array(9).fill(250), fetched: '2026-12-23', origin: 'cuzk' }); // prettier-ignore
const parcel = (number: string, x: number) => ({
  number,
  cadastre: 1,
  origin: 'cuzk',
  rings: [[[x, -1_044_020], [x + 10, -1_044_020], [x + 10, -1_044_010], [x, -1_044_010]]],
}); // prettier-ignore

it.each([true, false])('navrh-teren 7 (revize RS-5): výměna druhého podkladu, situace %s', (withBox) => {
  const f = fixture();
  const [west, east] = [parcel('1', -741_690), parcel('2', -741_490)];
  f.run('terrain.create', {
    grid: grid(-741_700),
    georef: { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 },
    parcels: [west, east],
  });
  const [sourceId] = f.run('terrain.addSource', { grid: grid(-741_500) });
  if (withBox)
    f.run('site.setParcels', { parcels: [west, east], box: { x0: -741_700, y0: -1_044_050, x1: -741_400, y1: -1_043_950 } }); // prettier-ignore
  f.run('terrain.replaceSource', { sourceId, grid: grid(-741_500), parcels: [parcel('2/1', -741_490)] });
  expect(f.model.site?.parcels.map((p) => p.number).sort()).toEqual(['1', '2/1']);
});

it('navrh-teren 7 (revize RS-5): terrain.update nahradí parcely celé i u dvou podkladů', () => {
  const f = fixture();
  f.run('terrain.create', {
    grid: grid(-741_700),
    georef: { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 },
    parcels: [parcel('1', -741_690), parcel('2', -741_490)],
  });
  f.run('terrain.addSource', { grid: grid(-741_500) });
  f.run('terrain.update', { parcels: [] });
  expect(f.model.site?.parcels).toEqual([]);
});
