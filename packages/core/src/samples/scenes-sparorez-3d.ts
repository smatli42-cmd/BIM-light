// Testovací scéna spárořezu ve 3D okně (prvky stavby 9, 3D náhled; 2026-12-07): koupelna s obkladem
// a dlažbou a velká hala s mozaikou 100 × 100 (zkouška výkonu – tisíce dlaždic na jedné ploše).
import { vec } from '../geometry/index.ts';
import { rect, tileLook } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const SPARY_3D_SCENE: Sample = {
  key: 'sparorez-3d',
  title: 'Spárořez ve 3D – obklad, dlažba, mozaika',
  kind: 'scena',
  date: '2026-12-07',
  description:
    'Otevři s &3d. Koupelna 2,9 × 4,9 m: obklad 300×600 do 2,10 m (nad ním malba) a dlažba 600×600 s ' +
    'posunutým počátkem; hala 6 × 4,9 m s mozaikou 100×100 (přes 2 900 dlaždic – zkouška výkonu). Ve 3D ' +
    'jsou spáry čarami na povrchu. Zkus: v liště 3D okna tlačítko Spáry (zapnout / vypnout), režim Bílý ' +
    'model a Skryté hrany (spáry zůstanou), Čárový a Skica (spáry zmizí); otáčej halou – nesmí se ' +
    'zpomalit; posuň příčku nebo okno v půdorysu – spáry se přepočítají; Ořez a Řez ořízne i spáry.',
  build(c) {
    const sid = c.storeyId;
    const [top, , , left] = rect(c, 'Obvodová zateplená 465', 9000, 5000);
    const partition = c.line(vec(3000, 0), vec(3000, 5000), {
      typeId: c.type('Příčka 125'),
      referenceLine: 'axis',
    });
    c.run('opening.create', { wallId: partition, offset: 3800, width: 800, height: 1970, sill: 0 });
    c.run('opening.create', { wallId: top, offset: 1000, width: 900, height: 600, sill: 1500 });
    c.run('opening.create', { wallId: left, offset: 1200, width: 1200, height: 1500, sill: 900 });
    const [bath] = c.run('room.create', { storeyId: sid, point: vec(1500, 2500), name: 'Koupelna' });
    const [hall] = c.run('room.create', { storeyId: sid, point: vec(6000, 2500), name: 'Hala' });
    c.run('covering.setZones', {
      roomId: bath,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.assign', { roomId: bath, place: 'floor', typeId: 'cov-floor-tiles-600' });
    c.run('covering.setOrigin', { roomId: bath, place: 'floor', offset: { x: 150, y: 0 } });
    const [mosaic] = c.run('coveringType.create', {
      name: 'Mozaika 100×100 béžová',
      kind: 'floor-tiles',
      materialId: 'mat-cov-paint-beige',
      appearanceId: tileLook(c, {
        name: 'Mozaika béžová 100 × 100',
        color: '#e9dcc3',
        format: { width: 100, height: 100, joint: 2 },
        lineColor: '#8a7a60',
      }),
      align: 'center',
    });
    c.run('covering.assign', { roomId: hall, place: 'floor', typeId: mosaic });
    c.run('covering.assign', { roomId: hall, place: 'walls', typeId: 'cov-paint-beige' });
    const view3d = Object.keys(c.model.views3d)[0];
    if (view3d) c.run('view3d.setTileJoints', { viewId: view3d, visible: true });
  },
};
