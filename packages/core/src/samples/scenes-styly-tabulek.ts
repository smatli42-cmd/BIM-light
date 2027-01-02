// Testovací scéna „styly tabulek“ (docs/STAV-styly-tabulek.md): vymyšlený dům o dvou podlažích, tabulky z makety
// (místnosti a dveře), skladby stěn s obrázkem a legenda bez stylu; všechny na jednom výkresu A2.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

type RoomRow = readonly [x: number, number: string, name: string, floor: string];

const GROUND: readonly RoomRow[] = [
  [1500, '1.01', 'Zádveří', 'keramická dlažba'],
  [4500, '1.02', 'Kuchyň', 'keramická dlažba'],
  [7500, '1.03', 'Obývací pokoj', 'dřevěná třívrstvá'],
  [10500, '1.04', 'Koupelna', 'keramická dlažba'],
];
const UPPER: readonly RoomRow[] = [
  [1500, '2.01', 'Ložnice', 'dřevěná třívrstvá'],
  [4500, '2.02', 'Dětský pokoj', 'dřevěná třívrstvá'],
  [7500, '2.03', 'Pracovna s knihovnou', 'vinyl'],
  [10500, '2.04', 'Koupelna', 'keramická dlažba'],
];

/** Čtyři místnosti v řadě; vrací příčky. */
function storey(c: SampleContext, storeyId: Id, rooms: readonly RoomRow[]): Id[] {
  c.run('wall.chain', {
    ...{ storeyId, typeId: c.type('Zdivo 300'), closed: true },
    points: [vec(0, 0), vec(0, 4000), vec(12000, 4000), vec(12000, 0)],
  });
  const inner = [3000, 6000, 9000].map((x) =>
    c.line(vec(x, 0), vec(x, 4000), { storeyId, typeId: c.type('Příčka 125') }),
  );
  for (const [x, number, name, floorFinish] of rooms) {
    const [roomId] = c.run('room.create', { storeyId, point: vec(x, 2000) });
    c.run('room.update', { roomId, number, name, floorFinish });
  }
  return inner;
}

function doors(c: SampleContext, walls: readonly Id[]) {
  walls.forEach((wallId, i) =>
    c.run('window.place', { wallId, template: 'dvere-1k', center: vec(3000 * (i + 1), 1200) }),
  );
}

/** Tabulky: dvě stejným stylem, skladby vlastním, nábytek bez stylu. */
function tables(c: SampleContext): Id[] {
  const make = (source: string, name: string, extra = {}) =>
    c.run('schedule.create', { source, name, ...extra })[0] as Id;
  // Jen tabulky scény: do čtyř výkazů přepíná okno tlačítky jako maketa.
  for (const scheduleId of Object.keys(c.model.schedules)) c.run('schedule.delete', { scheduleId });
  const rooms = make('rooms', 'Tabulka místností', {
    fields: ['number', 'name', 'area', 'floorFinish'],
    groupBy: ['storey'],
  });
  const list = make('doors', 'Výpis dveří');
  const walls = make('wall-types', 'Skladby stěn');
  const plain = make('walls', 'Stěny bez stylu', {
    fields: ['type', 'storey', 'thickness', 'length', 'count'],
  });
  c.run('schedule.setStyle', { scheduleIds: [rooms, list], styleId: 'tabulka-tmave-zahlavi' });
  c.run('schedule.setLook', {
    scheduleId: rooms,
    columns: { name: { width: 28 }, floorFinish: { width: 36 } },
  });
  c.run('schedule.setStyle', { scheduleIds: [walls], styleId: 'tabulka-jen-linky' });
  c.run('schedule.setLook', {
    scheduleId: walls,
    parts: { head: { color: '#1d3768', size: 2.5 } },
    pad: 1.5,
  });
  c.run('tableStyle.create', { name: 'Kancelář', scheduleId: walls });
  return [rooms, list, walls, plain];
}

export const STYLY_TABULEK_SCENE: Sample = {
  key: 'styly-tabulek',
  title: 'Výkazy – vzhled a styly tabulek',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Dům s osmi místnostmi a čtyři tabulky na jednom výkresu. Otevři Tabulku místností › Vzhled… (s přepínačem ' +
    'styly-tabulek). Zkus: najeď na styly vlevo a jeden použij; táhni modrý trojúhelník nad sloupcem Název, dlouhý ' +
    'text se zalomí; klikni na záhlaví a nahoře změň písmo a podklad; vyber čáru na obrázku a dej jí jinou tloušťku. ' +
    'Uložit do stylu změní i Výpis dveří, který má stejný styl. Stěny bez stylu vypadají jako dosud.',
  build(c) {
    const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 2800 });
    doors(c, storey(c, c.storeyId, GROUND));
    doors(c, storey(c, upper, UPPER));
    const ids = tables(c);
    const [sheetId] = c.run('sheet.create', { name: 'Tabulky', format: { key: 'A2', landscape: true } });
    // Středy tabulek na listu (mm).
    const spots = [vec(85, 345), vec(190, 240), vec(330, 350), vec(470, 240)];
    ids.forEach((id, i) => c.run('sheet.place', { sheetId, source: { kind: 'schedule', id }, at: spots[i] }));
  },
};
