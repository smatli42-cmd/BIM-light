// Testovací scéna „filtry výkazů“ (docs/STAV-vykazy-filtry.md): vymyšlený byt se dvěma místnostmi a podkrovím, výkazy
// s podmínkou na místnost, odolnost, tloušťku a podlaží, jeden výkaz bez podmínek a jeden, kterému nic nevyhoví.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

function rooms(c: SampleContext) {
  const at = { storeyId: c.storeyId };
  c.run('wall.chain', {
    ...{ ...at, typeId: c.type('Zdivo 300'), closed: true },
    points: [vec(0, 0), vec(0, 4000), vec(8000, 4000), vec(8000, 0)],
  });
  const inner = c.line(vec(4000, 0), vec(4000, 4000), { typeId: c.type('Příčka 125') });
  for (const [x, number, name] of [
    [2000, '1.01', 'Kuchyň'],
    [6000, '1.02', 'Pracovna'],
  ] as const) {
    const [roomId] = c.run('room.create', { ...at, point: vec(x, 2000) });
    c.run('room.update', { roomId, number, name });
  }
  return inner;
}

function furniture(c: SampleContext) {
  const add = (x: number, name: string, width: number, height: number) =>
    c.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point: vec(x, 3300), name, width, height, depth: 500, doors: 1 },
    });
  for (const x of [500, 1150, 1800]) add(x, 'Spodní skříňka', 600, 860);
  add(2700, 'Vysoká skříň', 600, 2100);
  add(4700, 'Knihovna', 1000, 2200);
  add(6000, 'Komoda', 1200, 800);
}

/** Obyčejné dveře a dveře s odolností EI 30. */
function doors(c: SampleContext, inner: Id) {
  const put = (y: number) =>
    c.run('window.place', { wallId: inner, template: 'dvere-1k', center: vec(4000, y) })[0] as Id;
  put(900);
  const fire = put(2500);
  const [typeId] = c.run('windowType.duplicate', {
    ...{ typeId: c.model.openings[fire]?.fill?.typeId, name: 'Dveře EI 30' },
  });
  c.run('windowType.update', { typeId, props: { fire: 'EI 30 DP3' } });
  c.run('opening.setFill', { openingIds: [fire], typeId });
}

/** Dvě tabulky místností, druhá jako kopie s jiným filtrem; každá na svém výkresu. */
function roomTables(c: SampleContext) {
  const only = (op: string) => ({ conditions: [{ field: 'Název', op, value: 'Kuchyň' }] });
  const [first] = c.run('schedule.create', {
    ...{ source: 'rooms', name: 'C Místnosti – kuchyň', filter: only('is') },
    fields: ['number', 'name', 'storey', 'area'],
  });
  const [second] = c.run('schedule.duplicate', { scheduleId: first, name: 'C Místnosti – ostatní' });
  c.run('schedule.update', { scheduleId: second, filter: only('isNot') });
  for (const scheduleId of [first, second]) c.run('sheet.placeSchedule', { scheduleId });
}

export const FILTRY_VYKAZU_SCENE: Sample = {
  key: 'filtry-vykazu',
  title: 'Výkazy – jen prvky, které splní podmínku',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Byt s kuchyní a pracovnou, podkroví se dvěma stěnami. Výkazy „A …“ jsou hotové s podmínkou a na výkresu, „B Nábytek“ ' +
    'je bez podmínek. Zkus: otevři B Nábytek › ozubené kolo › + Přidat podmínku… › Místnost › 1.01 Kuchyň; zbydou ' +
    'čtyři skříně a součet se přepočítá. Přidej druhou: Výška je větší než 1000. Koš podmínku odebere. Přejmenuj ' +
    'kuchyň: výkaz napíše, že filtru nic nevyhovuje, a nic se nerozbije. Výkazy „C …“ jsou dvě tabulky místností s jiným ' +
    'filtrem na dvou výkresech; druhá vznikla přes Obsah › nabídka řádku › Duplikovat.',
  build(c) {
    const inner = rooms(c);
    furniture(c);
    doors(c, inner);
    const [upper] = c.run('storey.create', { name: 'Podkroví', elevation: 3000, height: 2800 });
    c.line(vec(0, 0), vec(8000, 0), { storeyId: upper });
    c.line(vec(0, 4000), vec(8000, 4000), { storeyId: upper });
    const make = (source: string, name: string, conditions: object[], extra = {}) =>
      c.run('schedule.create', { source, name, filter: { conditions }, ...extra })[0] as Id;
    const walls = { fields: ['type', 'storey', 'thickness', 'length', 'count'], groupBy: ['storey'] };
    const shown = [
      make('furniture', 'A Nábytek v kuchyni', [{ field: 'Místnost', op: 'is', value: '1.01 Kuchyň' }]),
      make('doors', 'A Dveře s požární odolností', [{ field: 'Požární odolnost', op: 'notEmpty' }]),
      make('walls', 'A Stěny tlustší než 200 mm', [{ field: 'Tloušťka', op: 'greater', value: 200 }], walls),
      make('walls', 'A Stěny v podkroví', [{ field: 'Podlaží', op: 'is', value: 'Podkroví' }], walls),
    ];
    make('furniture', 'A Nic nevyhovuje', [{ field: 'Výška', op: 'greater', value: 5000 }]);
    make('furniture', 'B Nábytek', []);
    for (const scheduleId of shown.slice(0, 1)) c.run('sheet.placeSchedule', { scheduleId });
    roomTables(c);
  },
};
