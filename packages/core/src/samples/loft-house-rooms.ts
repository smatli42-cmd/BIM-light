// Místnosti domu s podkrovím: číslo, název, kategorie, podlaha ve skladbě (vinyl / dlažba), obklady a malby.
import { roomSurfaces } from '../covering/surfaces.ts';
import type { Id } from '../ids/index.ts';
import { allWalls } from '../wall/queries.ts';
import { floorWithTop } from './house-finishes.ts';
import { at, LOFT, ROOF, storey } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

type Finish = 'dry' | 'tiles' | 'wet';
/** Číslo, název, kategorie, povrchy, bod uvnitř a místo razítka (volné místo mimo nábytek). */
type Room = readonly [
  number: string,
  name: string,
  category: string,
  finish: Finish,
  point: readonly [number, number],
  stamp: readonly [number, number],
];

const GROUND: readonly Room[] = [
  ['1.01', 'Zádveří', 'Komunikace', 'tiles', [9000, 7000], [9620, 7200]],
  ['1.02', 'Hala', 'Komunikace', 'tiles', [5500, 5300], [6400, 5300]],
  ['1.03', 'Kuchyně', 'Kuchyně a stravování', 'tiles', [2000, 6000], [2000, 5700]],
  ['1.04', 'Obývací pokoj a jídelna', 'Obytné', 'dry', [3000, 3600], [3000, 3700]],
  ['1.05', 'Pracovna', 'Obytné', 'dry', [8000, 1300], [8250, 1850]],
  ['1.06', 'Technická místnost', 'Technické', 'tiles', [9000, 3700], [9000, 3800]],
  ['1.07', 'Koupelna', 'Hygienické', 'wet', [9000, 5000], [9620, 5080]],
];
const UPPER: readonly Room[] = [
  ['2.01', 'Hala', 'Komunikace', 'dry', [7800, 5300], [6000, 5300]],
  ['2.02', 'Ložnice', 'Obytné', 'dry', [1500, 2300], [1500, 2300]],
  ['2.03', 'Pokoj', 'Obytné', 'dry', [6000, 2300], [5700, 2300]],
  ['2.04', 'Pokoj', 'Obytné', 'dry', [9200, 2300], [9200, 2800]],
  ['2.05', 'Koupelna', 'Hygienické', 'wet', [2000, 6200], [1800, 6290]],
  ['2.06', 'Šatna', 'Skladové', 'dry', [9500, 6000], [9550, 6290]],
];

const WALLS: Record<Finish, readonly { typeId: string; top: number | null }[]> = {
  dry: [{ typeId: 'cov-paint-white', top: null }],
  tiles: [
    { typeId: 'cov-skirting-tiles', top: 80 },
    { typeId: 'cov-paint-white', top: null },
  ],
  wet: [
    { typeId: 'cov-tiling-300x600', top: 2100 },
    { typeId: 'cov-paint-white', top: null },
  ],
};

export function loftRooms(c: SampleContext) {
  const vinyl = floorWithTop(c, 'Podlaha s vinylem 150', 'Vinyl dub', 5);
  const tiles = floorWithTop(c, 'Podlaha s dlažbou 150', 'Dlažba keramická šedá', 10);
  const category = (name: string) => Object.values(c.model.roomCategories).find((k) => k.name === name)?.id;
  const rooms = (storeyId: Id, list: readonly Room[], clear: number) => {
    for (const [number, name, kind, finish, point, stamp] of list) {
      const [roomId] = c.run('room.create', {
        storeyId,
        point: at(...point),
        number,
        name,
        top: { kind: 'height', value: clear },
      });
      c.run('room.update', { roomId, categoryId: category(kind), stampAt: at(...stamp) });
      c.run('covering.setZones', { roomId, zones: WALLS[finish] });
      // Haly u schodiště bez úpravy podlahy a stropu: plocha povrchu nezná otvor schodiště (nášlap je ve skladbě).
      if (name !== 'Hala') {
        const floor = finish === 'dry' ? 'cov-vinyl-oak' : 'cov-floor-tiles-600';
        c.run('covering.assign', { roomId, place: 'floor', typeId: floor });
        if (storeyId === c.storeyId)
          c.run('covering.assign', { roomId, place: 'ceiling', typeId: 'cov-paint-white' });
      }
      c.run('slab.create', { storeyId, typeId: finish === 'dry' ? vinyl : tiles, roomId });
    }
  };
  rooms(c.storeyId, GROUND, 2600);
  rooms(storey(c, LOFT), UPPER, ROOF.ceiling);
  bareSlopedWalls(c);
}

/**
 * Štíty a příčné příčky podkroví zůstávají bez malby, v koupelně s obkladem do 1 300 mm (pod hranu předstěny): plochu úpravy
 * program ořezává jen rovně výškou stěny, takže by ve 3D čouhala nad střechu.
 */
function bareSlopedWalls(c: SampleContext) {
  const tiles = [{ typeId: 'cov-tiling-300x600', top: 1300 }];
  const bare = [{ typeId: null, top: null }];
  const across = new Set(
    allWalls(c.model)
      .filter((w) => w.storeyId !== c.storeyId && w.path.start.x === w.path.end.x)
      .map((w) => w.id),
  );
  for (const room of Object.values(c.model.rooms)) {
    const faces = roomSurfaces(c.model, room).filter((s) => s.wallId && across.has(s.wallId));
    const sides = new Map(faces.map((s) => [`${s.wallId}:${s.side}`, { wallId: s.wallId, side: s.side }]));
    for (const face of sides.values())
      c.run('covering.setZones', { roomId: room.id, ...face, zones: room.number === '2.05' ? tiles : bare });
  }
}
