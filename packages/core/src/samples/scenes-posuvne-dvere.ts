// Posuvné dveře skříně (STAV-nabytek-atyp „Posuvné dveře“, přepínač ?flags=posuvne-dvere): podkrovní pokoj
// se dvěma šatními skříněmi – vlevo dvě deskové křídla mezi boky, vpravo tři zrcadlová křídla před korpusem.
// Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { attic, cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

function slidingWardrobes(c: SampleContext) {
  const size = { height: 2200, depth: 600, plinth: 0, shelves: 4, doors: 2 };
  const [left] = cabinetAt(c, vec(600, 2500), {
    ...size,
    width: 2000,
    mark: 'A30',
    name: 'Šatní skříň posuvná',
  });
  if (left) c.run('cabinet.setSliding', { cabinetId: left, sliding: {} });
  const [right] = cabinetAt(c, vec(5400, 2500), {
    ...size,
    width: 2400,
    mark: 'A31',
    name: 'Šatní skříň se zrcadly',
  });
  if (right) {
    const sliding = { leaves: 3, mount: 'front', fill: 'mirror' };
    c.run('cabinet.setSliding', { cabinetId: right, sliding });
  }
  // Pohled na čelo A30 (rovina před skříní, díváme se ke štítu).
  c.run('section.create', {
    start: vec(1500, 1300),
    end: vec(1500, 3700),
    direction: 'left',
    name: 'Pohled A30',
  });
}

export const SLIDING_DOORS_SCENE: Sample = {
  key: 'posuvne-dvere',
  title: 'Posuvné dveře skříně – koleje, křídla, kování (přepínač posuvne-dvere)',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Podkrovní pokoj se dvěma šatními skříněmi. Vlevo A30 2000 × 2200 × 600 se dvěma deskovými křídly ' +
    'mezi boky, vpravo A31 2400 mm se třemi zrcadlovými křídly před korpusem (prostřední na přední koleji). ' +
    'Zkus: půdorys – osy kolejí a šipky posunu místo oblouků; Pohled A30 – vodorovná šipka na každém křídle; ' +
    'editor skříně › Ukázat ve 3D otevřenou – přední křídla přejedou přes zadní; editor › Čela › Dveře skříně: počet ' +
    'křídel, montáž, výplň, koleje; výpis kování ukáže kolejnice, vozíky, vodítka a hliníkové rámy zrcadel.',
  build(c) {
    attic(c);
    slidingWardrobes(c);
  },
};
