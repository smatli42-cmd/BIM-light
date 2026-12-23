// Scénář AI: situace s parcelami a snímkem (navrh-situace kap. 7 a 8, etapa S1): AI založí pohled, vloží podklady,
// označí řešený pozemek i sousední, posune číslo a zjistí, co je v pohledu vidět.
import { describe, expect, it } from 'vitest';
import { SITUACE_PHOTO } from '../samples/situace-photo.ts';
import { must, room, start } from './scenario-helpers.ts';

const DAY = '2026-12-23';
const [E, N] = [-741_600, -1_044_000];
const square = (x: number, y: number, w: number, h: number) => [[E + x, N + y], [E + x + w, N + y], [E + x + w, N + y + h], [E + x, N + y + h]]; // prettier-ignore
const PARCELS = [
  { number: '12/3', cadastre: 1, areaM2: 600, fetched: DAY, landKind: 5, rings: [square(-10, -10, 30, 20)] },
  { number: 'st. 7', cadastre: 1, areaM2: 200, fetched: DAY, landKind: 13, rings: [square(20, -10, 10, 20)] },
  { number: '40', cadastre: 1, areaM2: 900, fetched: DAY, landUse: 16, rings: [square(-40, 40, 90, 10)] },
];
interface ParcelOut {
  id: string;
  number: string;
  role: string | null;
  suggested: boolean;
  landKind: string | null;
  landUse: string | null;
}
interface Sources {
  images: { id: string; kB: number }[];
  views: {
    id: string;
    credit: string | null;
    movedNumbers: string[];
    backdrops: { id: string; visible: boolean }[];
  }[];
}

describe('navrh-situace S1: AI připraví situaci', () => {
  it('pohled, parcely, snímek, řešený pozemek a sousední, posun čísla; stejný výsledek jako myší', () => {
    const c = start();
    room(c);
    c.ai.call('project.setGeoreference', { sjtskY: -E, sjtskX: -N, rotationDeg: 20, elevationBpv: 250 });
    const viewId = must(c.ai.call<string[]>('situace.create', { scale: 200 })[0]);
    const box = { x0: E - 50, y0: N - 35, x1: E + 50, y1: N + 35 };
    c.ai.call('site.setParcels', { parcels: PARCELS, box });
    c.ai.call('site.addBackdrop', {
      viewId,
      image: { box, data: SITUACE_PHOTO, origin: 'cuzk', fetched: DAY },
    });
    const parcels = () => c.ai.call<ParcelOut[]>('site.parcels');
    const own = must(parcels().find((p) => p.number === '12/3'));
    expect(own).toMatchObject({ role: null, landKind: 'zahrada' });
    c.ai.call('site.setParcelRole', { parcelIds: [own.id], role: 'subject' });
    const near = parcels().filter((p) => p.suggested);
    expect(near.map((p) => p.number)).toEqual(['st. 7']);
    c.ai.call('site.setParcelRole', { parcelIds: near.map((p) => p.id), role: 'neighbour' });
    expect(parcels().find((p) => p.number === '40')).toMatchObject({ suggested: false, landUse: 'silnice' });
    c.ai.call('situace.moveNumber', { viewId, parcelId: own.id, at: { x: 5000, y: 5000 } });
    const s = () => c.ai.call<Sources>('site.sources', { viewId });
    expect(s().views[0]).toMatchObject({
      movedNumbers: [own.id],
      credit: 'Podklad: ČÚZK, 2026, CC BY 4.0, upraveno',
    });
    const photo = must(s().images[0]);
    c.ai.call('situace.setBackdrops', { viewId, backdrops: [{ id: photo.id, visible: false }] });
    expect(s().views[0]).toMatchObject({ credit: null });
    c.ai.call('site.removeBackdrop', { backdropId: photo.id });
    c.ai.call('site.removeBackdrop', { backdropId: 'parcels' });
    expect(s()).toMatchObject({ images: [], views: [{ backdrops: [], movedNumbers: [] }] });
    expect(() => c.ai.call('situace.setBackdrops', { viewId: c.viewId, backdrops: [] })).toThrow(
      /není situace/,
    );
  });
});
