// Testovací scéna skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08): koupelna s omítkou a dlažbou
// zadanými dvakrát (upozornění v info boxu), vedle správně zadaný pokoj, kód odstínu a výpis povrchových úprav.
import { vec } from '../geometry/index.ts';
import { floorWithTop } from './house-finishes.ts';
import type { Sample } from './types.ts';

export const FINISH_BUILDUP_SCENE: Sample = {
  key: 'skladba-uprava',
  title: 'Skladba × úprava povrchu – omítka a dlažba dvakrát, odstín, výpis povrchových úprav',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Vlevo koupelna: stěny mají omítku ve skladbě a navíc úpravu „Omítka štuková“, podlaha je skladba bez ' +
    'nášlapné vrstvy pod dlažbou. Zkus: klikni do koupelny – v info boxu › Povrchy jsou žlutá upozornění ' +
    '(omítka a dlažba zadané dvakrát). Vpravo pokoj zadaný správně: na stěnách malba, podlaha má ve skladbě ' +
    'vinyl 5 mm a úprava Vinyl dub určuje jen kladení. Výkazy › Výpis povrchových úprav: po místnostech ' +
    'skladba podlahy, nášlapná vrstva, sokl, stěny po zónách, výška obkladu, strop, odstín a upozornění. ' +
    'Editor typů › Povrchy › Malba bílá: Kód odstínu (NCS / RAL), Výrobce, Výrobek. Editor typů › Materiály: ' +
    'malby, dlažba a vinyl jsou v kategorii Povrchové úpravy, jádrová Omítka v kategorii Omítky.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Nosná zeď 330'),
      points: [vec(0, 0), vec(0, 3000), vec(7000, 3000), vec(7000, 0)],
      closed: true,
    });
    c.line(vec(3000, 0), vec(3000, 3000), { typeId: c.type('Příčka 100') });
    const [bath] = c.run('room.create', { storeyId: c.storeyId, point: vec(1500, 1500), name: 'Koupelna' });
    const [room] = c.run('room.create', { storeyId: c.storeyId, point: vec(5000, 1500), name: 'Pokoj' });
    c.run('covering.setZones', {
      roomId: bath,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-plaster', top: null },
      ],
    });
    c.run('covering.assign', { roomId: bath, place: 'floor', typeId: 'cov-floor-tiles-600' });
    c.run('covering.assign', { roomId: bath, place: 'ceiling', typeId: 'cov-paint-white' });
    c.run('slab.create', { storeyId: c.storeyId, typeId: c.slabType('Podlaha anhydrit 150'), roomId: bath });
    c.run('covering.setZones', {
      roomId: room,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 80 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('covering.assign', { roomId: room, place: 'floor', typeId: 'cov-vinyl-oak' });
    c.run('covering.assign', { roomId: room, place: 'ceiling', typeId: 'cov-paint-white' });
    const vinyl = floorWithTop(c, 'Podlaha anhydrit s vinylem 150', 'Vinyl dub', 5);
    c.run('slab.create', { storeyId: c.storeyId, typeId: vinyl, roomId: room });
    c.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'NCS S 0502-Y' });
    c.run('coveringType.update', {
      typeId: 'cov-paint-white',
      manufacturer: 'Barvy Vzor',
      product: 'Interiér Plus',
    });
  },
};
