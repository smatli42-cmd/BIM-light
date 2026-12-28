// Testovací scéna „druhy zařizovacích předmětů“ (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): rohová a volná vana,
// dvojumyvadlo, bidet závěsný i stojící, sprcha s ruční sprchou a oválné umyvadlo zapuštěné do desky. Vymyšlené rozměry.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const near = (c: SampleContext, x: number, y: number) => {
  const w = wallNear(c.model, c.storeyId, vec(x, y), 500);
  if (!w) throw new Error('Scéna koupelna-druhy: chybí stěna');
  return w.id;
};

/** Skříňka s deskou u dolní stěny, v ní oválné umyvadlo a za ním stojánková baterie. */
function washstand(c: SampleContext, wallId: string) {
  const [cabinet] = c.run('cabinet.create', {
    ...{ wallId, point: vec(1700, 0) },
    ...{ width: 900, height: 780, depth: 550, plinth: 0, doors: 2 },
  });
  const [worktop] = c.run('worktop.create', { cabinetIds: [cabinet] });
  const on = (template: string, y: number) =>
    c.run('item.place', {
      ...{ template, storeyId: c.storeyId, point: vec(1700, y), rotation: 180 },
      mount: { kind: 'face', host: { worktop } },
    });
  on('washbasinInset', 120);
  on('tapDeck', 45);
}

export const BATHROOM_KINDS_SCENE: Sample = {
  key: 'koupelna-druhy',
  title: 'Druhy zařizovacích předmětů – vany, dvojumyvadlo, bidet, ruční sprcha',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Koupelna 5 600 × 3 600 se všemi druhy předmětů koupelny. Zkus (adresa s ?flags=zarizovaci-predmety): klikni na rohovou ' +
    'vanu a v panelu ji přepni na Volnou nebo Vestavěnou, zůstane na místě. Klikni na popisek místnosti › Výkres koupelny: ' +
    'dvojumyvadlo má dvě osy a dvoje vývody, bidet ventily 215 a odpad 150, sprcha ruční sprchu. Ikona Zařizovací předměty › ' +
    'Vana › Rohová a klik u rohu: dosedne na obě stěny. Umyvadlo › Zapuštěné a klik na desku skříňky: vyřízne si ovál a ' +
    'okraj zůstane 20 nad ní.',
  build(c) {
    const { storeyId } = c;
    c.run('wall.chain', {
      ...{ storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(-300, -300), vec(5900, -300), vec(5900, 3900), vec(-300, 3900)],
    });
    const [top, left, bottom, right] = [
      near(c, 2800, 3600),
      near(c, 0, 1800),
      near(c, 2800, 0),
      near(c, 5600, 1800),
    ];
    const [typeId = ''] = c.run('windowType.create', { template: 'dvere-1k', name: 'Dveře 80/197' });
    c.run('windowType.update', { typeId, width: 800, height: 1970 });
    c.run('window.place', { wallId: bottom, typeId, center: vec(3300, 0) });
    const point = vec(3000, 1800);
    const place = (template: string, along: object) => c.run('item.place', { template, point, along })[0];
    const tub = place('bathtubCorner', { wall: top, from: 'left', axis: 700 });
    const double = place('washbasinDouble', { wall: top, from: tub, axis: 700 });
    const wc = place('wcWall', { wall: top, from: double, axis: 850 });
    place('bidetWall', { wall: top, from: wc, axis: 600 });
    place('shower', { wall: top, from: 'right', axis: 450 });
    place('bathtubFree', { wall: left, from: 'left', axis: 950 });
    place('bidet', { wall: right, from: 'right', axis: 600 });
    washstand(c, bottom);
    const [roomId] = c.run('room.create', { storeyId, point, name: 'Koupelna' });
    c.run('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('view.setMany', { viewIds: Object.keys(c.model.views), scale: 50 });
    c.run('fixture.dimension', { roomId });
    c.run('roomElevation.create', { roomId, fixtures: 'outlets' });
  },
};
