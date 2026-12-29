// Vymyšlený bytový dům z příkazů pro zkoušky velkého projektu: na podlaží chodba uprostřed a byty po obou stranách,
// podlaží se kopíruje nahoru, nahoře sedlová střecha, dva řezy, výkresy a výkazy. Velikost určuje volající, takže jde
// porovnat, jak počet výpočtů roste s modelem.
import { onCeiling, onWall, wallNear } from '../samples/electro-sample.ts';
import { buildSample } from '../samples/build.ts';
import type { SampleContext } from '../samples/types.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';

export interface BlockSize {
  /** Byty na jedné straně chodby. */
  readonly flats: number;
  readonly storeys: number;
  /** Nábytek, elektro, kóty a výkresy (bez nich jen stavba). */
  readonly full?: boolean;
}

const FLAT = 8000;
const DEPTH = 6000;
const HALL = 2000;
export const BLOCK_DEPTH = 2 * DEPTH + HALL;

/** Souřadnice bytu: x od levé stěny, y od fasády dovnitř (severní řada je zrcadlená). */
const place = (i: number, north: boolean) => (x: number, y: number) =>
  vec(i * FLAT + x, north ? BLOCK_DEPTH - y : y);

type At = ReturnType<typeof place>;

/** Stěny a otvory bytu; fasáda a stěna chodby jsou průběžné přes celý dům. */
function flatWalls(c: SampleContext, p: At, facade: Id, hall: Id, last: boolean) {
  const bearing = { typeId: c.type('Nosná zeď 330') };
  const part = { typeId: c.type('Příčka 125') };
  if (!last) c.line(p(FLAT, 0), p(FLAT, DEPTH), bearing);
  const living = c.line(p(4500, 0), p(4500, DEPTH), part);
  const bed = c.line(p(4500, 3500), p(FLAT, 3500), part);
  c.line(p(6300, 3500), p(6300, DEPTH), part);
  c.line(p(0, 4800), p(1200, 4800), part);
  c.line(p(1200, 4800), p(1200, DEPTH), part);
  c.line(p(7000, 0), p(7000, 900), part);
  c.line(p(7000, 900), p(FLAT, 900), part);
  const open = (wallId: Id, at: ReturnType<At>, width: number, height: number, sill: number) =>
    c.run('opening.create', { wallId, center: at, width, height, sill });
  open(facade, p(2200, 0), 1800, 1500, 900);
  open(facade, p(5800, 0), 1500, 1500, 900);
  open(hall, p(5400, DEPTH), 900, 2000, 0);
  open(living, p(4500, 4600), 800, 2000, 0);
  open(bed, p(5400, 3500), 800, 2000, 0);
}

function flatRooms(c: SampleContext, p: At) {
  const room = (name: string, at: ReturnType<At>, wet = false) => {
    const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: at, name });
    if (!roomId) return;
    const zones = wet
      ? [
          { typeId: 'cov-tiling-300x600', top: 1500 },
          { typeId: 'cov-paint-white', top: null },
        ]
      : [{ typeId: 'cov-paint-white', top: null }];
    c.run('covering.setZones', { roomId, zones });
    const typeId = wet ? 'cov-floor-tiles-600' : 'cov-vinyl-oak';
    c.run('covering.assign', { roomId, place: 'floor', typeId });
    c.run('slab.create', { storeyId: c.storeyId, typeId: c.slabType('Podlaha anhydrit 150'), roomId });
  };
  room('Obývací pokoj', p(2500, 2500));
  room('Ložnice', p(6200, 1800));
  room('Předsíň', p(5400, 5200));
  room('Koupelna', p(7200, 5000), true);
}

function flatFurniture(c: SampleContext, p: At, north: boolean) {
  const kitchen = wallNear(c, p(4300, 2000));
  const cabinetIds = [1200, 1800, 2400].flatMap((y) =>
    c.run('cabinet.create', {
      ...{ wallId: kitchen, point: p(4400, y), width: 600, height: 870, depth: 560 },
      ...{ plinth: 100, plinthStyle: 'legs', doors: 1, name: 'Kuchyňská spodní' },
    }),
  );
  c.run('worktop.create', { cabinetIds });
  const item = (template: string, at: ReturnType<At>, rotation: number) =>
    c.run('item.place', { template, storeyId: c.storeyId, point: at, rotation });
  item('bed', p(6300, 1700), north ? 180 : 0);
  item('table', p(1800, 3200), 0);
  item('wc', p(7300, 3700), north ? 0 : 180);
  onWall(c, 'socket2', p(500, 2000), { mark: 'Z1' });
  onWall(c, 'socket2', p(7600, 2500), { mark: 'Z2' });
  onWall(c, 'switch1', p(4300, 5300), { mark: 'S1' });
  onCeiling(c, 'lamp', p(2200, 2500), { mark: 'S1' });
}

/** Typické podlaží: byty po obou stranách chodby, chodba, strop pod ním. */
function storey(c: SampleContext, s: BlockSize) {
  const w = s.flats * FLAT;
  const outer = { typeId: c.type('Obvodová zateplená 465') };
  // Obvod po směru hodin (vnější líc ven).
  const [north, , south] = c.run('wall.rectangle', {
    ...{ storeyId: c.storeyId, ...outer, a: vec(0, 0), b: vec(w, BLOCK_DEPTH) },
  });
  const facades = [south ?? '', north ?? ''];
  const halls = [DEPTH, DEPTH + HALL].map((y) =>
    c.line(vec(0, y), vec(w, y), { typeId: c.type('Nosná zeď 330') }),
  );
  for (const side of [0, 1])
    for (let i = 0; i < s.flats; i++)
      flatWalls(c, place(i, side === 1), facades[side] ?? '', halls[side] ?? '', i === s.flats - 1);
  c.run('slab.create', {
    ...{ storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250') },
    rect: { a: vec(-315, -315), b: vec(w + 315, BLOCK_DEPTH + 315) },
  });
  for (const north of [false, true])
    for (let i = 0; i < s.flats; i++) {
      flatRooms(c, place(i, north));
      if (s.full) flatFurniture(c, place(i, north), north);
    }
  c.run('room.create', { storeyId: c.storeyId, point: vec(4000, DEPTH + HALL / 2), name: 'Chodba' });
  if (!s.full) return;
  for (const wallId of facades) c.run('dimension.wholeWall', { wallId, viewId: c.viewId, walls: true });
}

function roof(c: SampleContext, s: BlockSize, storeyId: Id) {
  const w = s.flats * FLAT;
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  const [roofId] = c.run('roof.create', {
    ...{ storeyId, typeId, shape: 'gable', slope: 30, overhang: 500, refOffset: 3000 },
    rect: { a: vec(-465, -465), b: vec(w + 465, BLOCK_DEPTH + 465) },
  });
  const outer = c.type('Obvodová zateplená 465');
  const wallIds = Object.values(c.model.elements).flatMap((e) =>
    e.category === 'wall' && e.storeyId === storeyId && e.typeId === outer ? [e.id] : [],
  );
  c.run('wall.attachRoof', { wallIds, roofId });
}

function drawings(c: SampleContext) {
  const sheet = (name: string) =>
    c.run('sheet.create', { name, format: { key: 'A1', landscape: true } })[0] ?? '';
  const put = (sheetId: Id, kind: string, id: Id) =>
    c.run('sheet.place', { sheetId, source: { kind, id }, at: vec(350, 300) });
  const styleId = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt')?.id;
  for (const st of Object.values(c.model.storeys)) {
    const [id = ''] = c.run('view.create', {
      storeyId: st.id,
      styleId,
      name: `Půdorys ${st.name}`,
      scale: 100,
    });
    put(sheet(st.name), 'view', id);
  }
  for (const x of Object.values(c.model.sections).filter((x) => x.kind === 'section'))
    put(sheet(x.name), 'section', x.id);
  c.run('schedule.create', { source: 'rooms', name: 'Tabulka místností' });
  c.run('schedule.create', { source: 'walls', name: 'Výkaz stěn' });
}

export function blockHouse(s: BlockSize): Model {
  return buildSample(
    {
      ...{ key: 'bytovy-dum', title: 'Bytový dům – zkouška', description: '', kind: 'scena', date: '' },
      build(c) {
        storey(c, s);
        let top = c.storeyId;
        for (let i = 1; i < s.storeys; i++) top = c.run('storey.duplicate', { storeyId: top })[0] ?? top;
        roof(c, s, top);
        const w = s.flats * FLAT;
        c.run('section.create', { start: vec(2200, -2500), end: vec(2200, BLOCK_DEPTH + 2500) });
        c.run('section.create', { start: vec(-2500, 2000), end: vec(w + 2500, 2000) });
        if (s.full) drawings(c);
      },
    },
    sequentialIds(),
  );
}
