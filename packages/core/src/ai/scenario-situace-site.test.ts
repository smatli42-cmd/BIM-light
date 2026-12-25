// Scénář AI: sítě a přípojky v situaci (navrh-situace kap. 7 a 8, etapa S3): AI vloží orientační sítě, nakreslí přípojku,
// zjistí délku, pásmo a pozemky pod ní, označí je a na výkrese najde upozornění.
import { describe, expect, it } from 'vitest';
import { SITUACE_NET } from '../samples/situace-net.ts';
import { must, room, start } from './scenario-helpers.ts';

const DAY = '2026-12-25';
const [E, N] = [-741_600, -1_044_000];
const square = (x: number, y: number, w: number, h: number) => [[E + x, N + y], [E + x + w, N + y], [E + x + w, N + y + h], [E + x, N + y + h]]; // prettier-ignore
const PARCELS = [
  { number: '12/3', cadastre: 1, areaM2: 600, fetched: DAY, rings: [square(-10, -10, 30, 20)] },
  { number: '40', cadastre: 1, areaM2: 900, fetched: DAY, landUse: 16, rings: [square(-20, -40, 10, 90)] },
];
interface UtilityOut {
  id: string;
  name: string;
  lengthM: number;
  zone: { side: number | null; law: string };
  zoneKinds: { key: string }[];
  points: { x: number; y: number }[];
  parcels: { id: string; number: string; lengthM: number; suggested: boolean }[];
}

describe('navrh-situace S3: AI přidá sítě a nakreslí přípojku', () => {
  it('sítě s upozorněním, přípojka, pásmo podle předpisu, dotčený pozemek, úprava a smazání', () => {
    const c = start();
    room(c);
    c.ai.call('project.setGeoreference', { sjtskY: -E, sjtskX: -N, rotationDeg: 0, elevationBpv: 250 });
    const viewId = must(c.ai.call<string[]>('situace.create', { preset: 'c3' })[0]);
    const box = { x0: E - 56.5, y0: N - 40, x1: E + 56.5, y1: N + 40 };
    c.ai.call('site.setParcels', { parcels: PARCELS, box });
    const image = {
      box,
      data: SITUACE_NET.water,
      kind: 'network',
      layer: 'water',
      origin: 'cuzk',
      fetched: DAY,
    };
    c.ai.call('site.addBackdrop', { viewId, image });
    const view = () =>
      must(
        c.ai.call<{ views: { warning: string | null; legend: string[] }[] }>('site.sources', { viewId })
          .views[0],
      );
    expect(view().warning).toMatch(/Nenahrazují vyjádření správců/);
    expect(view().legend).toContain('vodovod, stávající orientačně');

    const points = [{ x: 0, y: 2000 }, { x: -15_000, y: 2000 }]; // prettier-ignore
    c.ai.call('site.addUtility', { kind: 'water', points, dn: 32, viewId });
    const list = () => c.ai.call<UtilityOut[]>('site.utilities');
    const own = must(list()[0]);
    expect(own).toMatchObject({ name: 'Vodovodní přípojka', lengthM: 15, points, zone: { side: 1.5 } });
    expect(own.parcels.map((p) => [p.number, p.lengthM, p.suggested])).toEqual([
      ['12/3', 10, true],
      ['40', 5, true],
    ]);
    c.ai.call('site.setParcelRole', { parcelIds: [must(own.parcels[0]).id], role: 'subject' });
    c.ai.call('site.setParcelRole', { parcelIds: [must(own.parcels[1]).id], role: 'affected' });
    expect(list()[0]?.parcels.some((p) => p.suggested)).toBe(false);

    c.ai.call('site.updateUtility', { utilityId: own.id, kind: 'power', dn: null });
    expect(must(list()[0]).zoneKinds.map((k) => k.key)).toContain('power-air-low');
    c.ai.call('site.updateUtility', { utilityId: own.id, zoneKey: 'power-air-low' });
    expect(list()[0]?.zone.side).toBe(0);
    c.ai.call('site.deleteUtility', { utilityIds: [own.id] });
    expect(list()).toEqual([]);
  });
});
