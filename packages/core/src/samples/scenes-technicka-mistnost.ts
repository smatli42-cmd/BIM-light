// Testovací scéna „technická místnost“ (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5 B): pračka a na ní sušička v rohu,
// samostatná sušička, výlevka, dřez s odkapem v desce a otopný žebřík. Vymyšlené rozměry.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import { FIXTURE_LIST } from '../schedule/fixture-list.ts';
import type { Sample, SampleContext } from './types.ts';

const near = (c: SampleContext, x: number, y: number) => {
  const w = wallNear(c.model, c.storeyId, vec(x, y), 500);
  if (!w) throw new Error('Scéna technicka-mistnost: chybí stěna');
  return w.id;
};

/** Skříňka s deskou v levém rohu, v ní dřez s odkapem. */
function kitchenSink(c: SampleContext, wallId: string) {
  const [cabinet] = c.run('cabinet.create', {
    ...{ wallId, point: vec(500, 2400) },
    ...{ width: 1000, height: 860, depth: 600, plinth: 100, doors: 2, top: 'rails' },
  });
  const [worktop] = c.run('worktop.create', { cabinetIds: [cabinet] });
  c.run('item.place', {
    ...{ template: 'kitchenSink', storeyId: c.storeyId, point: vec(500, 2350) },
    mount: { kind: 'face', host: { worktop } },
  });
}

export const UTILITY_ROOM_SCENE: Sample = {
  key: 'technicka-mistnost',
  title: 'Technická místnost – pračka se sušičkou, výlevka, dřez s odkapem, žebřík',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Technická místnost 3 600 × 2 400. Zkus (adresa s ?flags=zarizovaci-predmety): klikni na pračku v pravém rohu a vypni ' +
    'Na sobě se sušičkou, nebo ji v řádku Druh přepni na sušičku. Klikni na dřez a změň Odkap na Vlevo: vana, výřez v desce ' +
    'i vývody se přesunou. Klikni na popisek místnosti › Výkres předmětů: pračka má kohout 500 a sifon 550, výlevka odpad 180. ' +
    'V témže panelu jsou Štítky a Výpis zařizovacích předmětů; podoba Karty ve výpisu je legenda. ' +
    'Ikona Zařizovací předměty › Žebřík a klik u stěny: visí 500 nad podlahou.',
  build(c) {
    const { storeyId } = c;
    c.run('wall.chain', {
      ...{ storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(-300, -300), vec(3900, -300), vec(3900, 2700), vec(-300, 2700)],
    });
    const [top, left, bottom] = [near(c, 1800, 2400), near(c, 0, 1200), near(c, 1800, 0)];
    const [typeId = ''] = c.run('windowType.create', { template: 'dvere-1k', name: 'Dveře 80/197' });
    c.run('windowType.update', { typeId, width: 800, height: 1970 });
    c.run('window.place', { wallId: bottom, typeId, center: vec(2700, 0) });
    kitchenSink(c, top);
    const point = vec(1800, 1200);
    const place = (template: string, along: object, params: object = {}) =>
      c.run('item.place', { template, point, along, params })[0];
    const washer = place('washer', { wall: top, from: 'right', axis: 300 }, { stack: 1 });
    const dryer = place('dryer', { wall: top, from: washer, axis: 300 });
    place('slopSink', { wall: top, from: dryer, axis: 450 });
    place('towelRadiator', { wall: left, from: 'left', axis: 800 });
    const [roomId] = c.run('room.create', { storeyId, point, name: 'Technická místnost' });
    c.run('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('view.setMany', { viewIds: Object.keys(c.model.views), scale: 50 });
    c.run('fixture.dimension', { roomId });
    c.run('fixture.tag', { roomId });
    c.run('schedule.create', { ...FIXTURE_LIST });
    c.run('roomElevation.create', { roomId, fixtures: 'outlets' });
  },
};
