// Podmínky filtru výkazu (docs/STAV-vykazy-filtry.md, akceptační list 1–6). Míry a názvy jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { FieldCondition } from '../label/types.ts';
import { composeSheet } from '../sheet/compose.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS, type ScheduleTable } from './compute.ts';
import { conditionValues, hasConditions } from './conditions.ts';
import { scheduleToCsv } from './csv.ts';
import { filterFor } from './filter-scope.ts';
import { DEFAULT_FILTER, SCHEDULE_SOURCES, type ScheduleSource } from './types.ts';

const T = 'STAV-vykazy-filtry';

const table = (f: Fixture, id: Id): ScheduleTable => computeSchedule(f.model, f.model.schedules[id]!);
const items = (t: ScheduleTable) => t.rows.filter((r) => r.kind === 'item');
const column = (t: ScheduleTable, key: string) => items(t).map((r) => r.cells[key]);
const total = (t: ScheduleTable, key: string) => t.rows.find((r) => r.kind === 'total')?.cells[key];

function make(f: Fixture, source: ScheduleSource, conditions: unknown[], extra: object = {}): Id {
  const [id = ''] = f.run('schedule.create', {
    ...{ source, name: 'Výkaz', groupBy: [], itemize: true, filter: { conditions }, ...extra },
  });
  return id;
}

/** Dvě místnosti 4 × 4 m vedle sebe (obvod 300, příčka 125) a druhé podlaží s jednou stěnou. */
function flat() {
  const f = fixture();
  const at = { storeyId: f.storeyId };
  f.run('wall.chain', {
    ...{ ...at, typeId: f.type('Zdivo 300'), closed: true },
    points: [vec(0, 0), vec(0, 4000), vec(8000, 4000), vec(8000, 0)],
  });
  const inner = f.line(vec(4000, 0), vec(4000, 4000), { typeId: f.type('Příčka 125') });
  const [kitchen = ''] = f.run('room.create', { ...at, point: vec(2000, 2000) });
  const [study = ''] = f.run('room.create', { ...at, point: vec(6000, 2000) });
  f.run('room.update', { roomId: kitchen, number: '1.01', name: 'Kuchyň' });
  f.run('room.update', { roomId: study, number: '1.02', name: 'Pracovna' });
  const box = { ...at, width: 600, height: 720, depth: 500, doors: 1 };
  for (const x of [600, 1300, 2000]) f.run('cabinet.create', { ...box, point: vec(x, 3000) });
  f.run('cabinet.create', { ...box, point: vec(5000, 3000), width: 900, height: 2100 });
  return { f, inner, kitchen, study };
}

describe(`${T} 1: podmínky`, () => {
  it(`${T} 1: pole jde zadat názvem i klíčem, víc podmínek platí zároveň, [] je zruší`, () => {
    const { f } = flat();
    const id = make(f, 'furniture', [
      { field: 'Výška', op: 'less', value: '1 000,5' },
      { field: 'room', op: 'is', value: '1.01 Kuchyň' },
    ]);
    expect(f.model.schedules[id]?.filter.conditions).toEqual([
      { field: 'height', op: 'less', value: 1000.5 },
      { field: 'room', op: 'is', value: '1.01 Kuchyň' },
    ]);
    expect(items(table(f, id))).toHaveLength(3);
    f.run('schedule.update', { scheduleId: id, filter: { conditions: [] } });
    expect(f.model.schedules[id]?.filter).not.toHaveProperty('conditions');
    expect(items(table(f, id))).toHaveLength(4);
  });

  it.each<[string, FieldCondition, number]>([
    ['je', { field: 'width', op: 'is', value: 900 }, 1],
    ['není', { field: 'width', op: 'isNot', value: 900 }, 3],
    ['obsahuje', { field: 'room', op: 'contains', value: 'kuch' }, 3],
    ['větší než', { field: 'height', op: 'greater', value: 720 }, 1],
    ['menší než', { field: 'height', op: 'less', value: 2100 }, 3],
    ['prázdné', { field: 'upholstery', op: 'empty' }, 4],
    ['vyplněno', { field: 'upholstery', op: 'notEmpty' }, 0],
  ])(`${T} 1: porovnání %s`, (_name, c, count) => {
    const { f } = flat();
    expect(items(table(f, make(f, 'furniture', [c])))).toHaveLength(count);
  });

  it(`${T} 1: hodnoty k výběru jsou z projektu, podmínky je neomezují`, () => {
    const { f } = flat();
    const id = make(f, 'furniture', [{ field: 'room', op: 'is', value: '1.01 Kuchyň' }]);
    const values = (key: string) =>
      conditionValues(f.model, SCHEDULE_SOURCE_DEFS.furniture, f.model.schedules[id]!, key);
    expect(values('room')).toEqual(['1.01 Kuchyň', '1.02 Pracovna']);
    expect(values('width')).toEqual(['600', '900']);
    expect(values('order')).toEqual([]);
  });

  it(`${T} 1: ano / ne se vybírá tak, jak je v tabulce`, () => {
    const { f } = flat();
    const bearing = (op: 'is' | 'isNot', value: string) =>
      items(table(f, make(f, 'walls', [{ field: 'Nosná', op, value }]))).length;
    expect(bearing('is', 'ano') + bearing('is', 'ne')).toBe(5);
    expect(bearing('is', 'ano')).toBe(4);
    expect(bearing('isNot', 'ano')).toBe(1);
    expect(bearing('is', 'true')).toBe(4);
  });

  it(`${T} 1: neznámé pole, chybějící hodnota a text místo čísla se odmítnou`, () => {
    const { f } = flat();
    const bad = (c: object) => () => make(f, 'walls', [c]);
    expect(bad({ field: 'Tloustka stěny', op: 'greater', value: 200 })).toThrow('Podobné: „Tloušťka“');
    expect(bad({ field: 'Tloušťka', op: 'greater' })).toThrow('nemá hodnotu');
    expect(bad({ field: 'Tloušťka', op: 'greater', value: 'hodně' })).toThrow('potřebuje číslo');
    expect(() => make(f, 'site-legend', [{ field: 'label', op: 'notEmpty' }])).toThrow('řídí se pohledem');
  });
});

describe(`${T} 2: příklady ze zadání`, () => {
  it(`${T} 2: jen nábytek v jedné místnosti`, () => {
    const { f } = flat();
    const t = table(f, make(f, 'furniture', [{ field: 'Místnost', op: 'is', value: '1.02 Pracovna' }]));
    expect(column(t, 'room')).toEqual(['1.02 Pracovna']);
  });

  it(`${T} 2: jen dveře s požární odolností`, () => {
    const { f, inner } = flat();
    const put = (y: number) =>
      f.run('window.place', { wallId: inner, template: 'dvere-1k', center: vec(4000, y) })[0] as Id;
    const [plain, fire] = [put(1000), put(2800)];
    const typeOf = (id: Id) => f.model.openings[id]?.fill?.typeId as Id;
    const [own = ''] = f.run('windowType.duplicate', { typeId: typeOf(fire), name: 'Dveře EI 30' });
    f.run('windowType.update', { typeId: own, props: { fire: 'EI 30 DP3' } });
    f.run('opening.setFill', { openingIds: [fire], typeId: own });
    expect(typeOf(plain)).not.toBe(typeOf(fire));
    const t = table(f, make(f, 'doors', [{ field: 'Požární odolnost', op: 'notEmpty' }]));
    expect(column(t, 'fire')).toEqual(['EI 30 DP3']);
    expect(total(t, 'count')).toBe(1);
  });

  it(`${T} 2: jen stěny tlustší než 200 mm, i když Tloušťka není sloupec`, () => {
    const { f } = flat();
    const thick = [{ field: 'thickness', op: 'greater', value: 200 }];
    expect(column(table(f, make(f, 'walls', thick)), 'thickness')).toEqual([300, 300, 300, 300]);
    const t = table(f, make(f, 'walls', thick, { fields: ['type', 'count'] }));
    expect(total(t, 'count')).toBe(4);
  });

  it(`${T} 2: jen prvky jednoho podlaží`, () => {
    const { f } = flat();
    const [upper = ''] = f.run('storey.create', { name: 'Podkroví', elevation: 3000, height: 2800 });
    f.line(vec(0, 0), vec(3000, 0), { storeyId: upper });
    const t = table(f, make(f, 'walls', [{ field: 'Podlaží', op: 'is', value: 'Podkroví' }]));
    expect(column(t, 'storey')).toEqual(['Podkroví']);
  });
});

describe(`${T} 3: součty a název`, () => {
  it(`${T} 3: mezisoučty, celkem a CSV jen z řádků, které prošly`, () => {
    const { f } = flat();
    const shown = { fields: ['type', 'count', 'length'], groupBy: ['type'] };
    const t = table(f, make(f, 'walls', [{ field: 'thickness', op: 'less', value: 200 }], shown));
    expect(t.rows.map((r) => [r.kind, r.cells['count']])).toEqual([
      ['group', undefined],
      ['item', 1],
      ['subtotal', 1],
      ['total', 1],
    ]);
    expect(t).toMatchObject({ nameNote: 'filtrováno', conditions: 'Tloušťka je menší než 200 mm' });
    const csv = scheduleToCsv(t);
    expect(csv).not.toContain('Zdivo 300');
    expect(csv).toContain('Filtr: Tloušťka je menší než 200 mm');
  });

  it(`${T} 3: řádek za skupinu sečte jen prvky, které prošly`, () => {
    const { f } = flat();
    const grouped = { fields: ['size', 'count'], groupBy: ['size'], itemize: false };
    const t = table(f, make(f, 'furniture', [{ field: 'room', op: 'contains', value: 'Kuchyň' }], grouped));
    expect(items(t).map((r) => r.cells['count'])).toEqual([3]);
    expect(total(t, 'count')).toBe(3);
  });

  it(`${T} 3: titulek na výkresu (i v PDF) má „filtrováno“ a list jen řádky, které prošly`, () => {
    const { f } = flat();
    const id = make(f, 'walls', [{ field: 'thickness', op: 'greater', value: 200 }]);
    f.run('sheet.placeSchedule', { scheduleId: id });
    const sheetId = Object.keys(f.model.sheets).at(-1)!;
    const text = JSON.stringify(composeSheet(f.model, sheetId));
    expect(text).toContain('Výkaz – filtrováno');
    expect(text).toContain('Zdivo 300');
    expect(text).not.toContain('Příčka 125');
  });

  it(`${T} 3: „včetně bouraných“ jen když bourané filtrem prošly`, () => {
    const { f, inner } = flat();
    f.run('wall.setProperties', { wallIds: [inner], status: 'demolished' });
    const note = (op: string) =>
      table(
        f,
        make(f, 'walls', [], {
          filter: { statuses: [], conditions: [{ field: 'thickness', op, value: 200 }] },
        }),
      ).nameNote;
    expect(note('greater')).toBe('filtrováno');
    expect(note('less')).toBe('včetně bouraných, filtrováno');
  });

  it(`${T} 3: nadpis sestavy nábytku zůstane, dokud z ní něco projde`, () => {
    const { f } = flat();
    const ids = Object.keys(f.model.cabinets).slice(0, 2);
    f.run('assembly.create', { memberIds: ids, name: 'Linka' });
    f.run('cabinet.setCorpus', { cabinetId: ids[0], width: 650 });
    const names = (c: object) => column(table(f, make(f, 'furniture', [c])), 'name');
    expect(names({ field: 'width', op: 'is', value: 650 })).toHaveLength(2);
    expect(names({ field: 'width', op: 'is', value: 650 })[0]).toBe('Linka');
    expect(names({ field: 'width', op: 'greater', value: 800 })).not.toContain('Linka');
  });

  it(`${T} 3: výpis podhledů si součty přepočítá podle toho, co prošlo`, () => {
    const { f, kitchen, study } = flat();
    for (const roomId of [kitchen, study]) f.run('ceiling.create', { roomId });
    const fields = ['mark', 'text', 'level', 'area', 'length', 'count'];
    const area = (t: ScheduleTable, name: string) =>
      t.rows
        .filter((r) => String(r.cells['text']).includes(name))
        .reduce((n, r) => n + Number(r.cells['area'] ?? 0), 0);
    const all = table(f, make(f, 'ceilings', [], { fields, sortBy: 'order' }));
    const one = table(
      f,
      make(f, 'ceilings', [{ field: 'Místnost', op: 'contains', value: 'Kuchyň' }], {
        fields,
        sortBy: 'order',
      }),
    );
    const sum = area(one, 'Podhled celkem');
    expect(sum).toBeGreaterThan(0);
    expect(sum).toBeLessThan(area(all, 'Podhled celkem'));
    const walls = table(
      f,
      make(f, 'ceilings', [{ field: 'text', op: 'contains', value: 'Napojení' }], {
        fields,
        sortBy: 'order',
      }),
    );
    expect(walls.rows.map((r) => r.cells['text'])).toEqual(['Napojení na stěny']);
  });
});

describe(`${T} 4–5: prázdný výsledek a dosavadní výkazy`, () => {
  it(`${T} 4: smazaná nebo přejmenovaná místnost výkaz vyprázdní a výkaz to napíše všude`, () => {
    const { f, study } = flat();
    const id = make(f, 'furniture', [{ field: 'Místnost', op: 'is', value: '1.02 Pracovna' }]);
    const note = 'Filtru nic nevyhovuje: Místnost je 1.02 Pracovna.';
    f.run('room.update', { roomId: study, name: 'Ložnice' });
    expect(table(f, id)).toMatchObject({ rows: [], notes: [note] });
    f.run('selection.delete', { roomIds: [study] });
    expect(table(f, id)).toMatchObject({ rows: [], notes: [note] });
    expect(scheduleToCsv(table(f, id))).toContain(note);
    f.run('sheet.placeSchedule', { scheduleId: id });
    expect(JSON.stringify(composeSheet(f.model, Object.keys(f.model.sheets).at(-1)!))).toContain(
      'Filtru nic nevyhovuje',
    );
  });

  it(`${T} 5: výkaz bez podmínek nemá poznámku, v CSV řádek Filtr ani nové pole v souboru`, () => {
    const { f } = flat();
    const [id = ''] = f.run('schedule.create', { source: 'walls', name: 'Stěny' });
    const t = table(f, id);
    expect(t).not.toHaveProperty('nameNote');
    expect(t).not.toHaveProperty('conditions');
    expect(scheduleToCsv(t)).not.toContain('Filtr');
    expect(f.model.schedules[id]?.filter).not.toHaveProperty('conditions');
  });

  it(`${T} 5: každý zdroj snese podmínku na kterékoli své pole`, () => {
    const { f } = flat();
    for (const source of SCHEDULE_SOURCES.filter(hasConditions))
      for (const { key } of SCHEDULE_SOURCE_DEFS[source].fields.filter((x) => x.key !== 'order')) {
        const id = make(f, source, [{ field: key, op: 'contains', value: 'tohle tu není' }]);
        expect(table(f, id).rows, `${source} ${key}`).toEqual([]);
      }
  });

  it(`${T} 5: do šablony jdou podmínky na vlastnosti, na místnost projektu ne`, () => {
    const thick: FieldCondition = { field: 'thickness', op: 'greater', value: 200 };
    const room: FieldCondition = { field: 'room', op: 'is', value: '1.01' };
    const kept = filterFor({ ...DEFAULT_FILTER, conditions: [thick, room] }, () => true);
    expect(kept.conditions).toEqual([thick]);
    for (const field of ['room', 'roomNumber', 'roomName'])
      expect(
        filterFor({ ...DEFAULT_FILTER, conditions: [{ ...room, field }] }, () => true),
        field,
      ).toEqual(DEFAULT_FILTER);
  });

  it(`${T} 4: vadná stěna v souboru nezruší nabídku hodnot`, () => {
    const { f, inner } = flat();
    const id = make(f, 'walls', []);
    const wall = { ...f.model.elements[inner]!, typeId: 'není' } as never;
    const m = { ...f.model, elements: { ...f.model.elements, [inner]: wall } };
    const def = m.schedules[id]!;
    expect(computeSchedule(m, def).rows.length).toBeGreaterThan(0);
    expect(conditionValues(m, SCHEDULE_SOURCE_DEFS.walls, def, 'thickness')).toEqual(['300']);
  });

  it(`${T} 6: číslo zadané proti textu najde 1.01 i 1,01`, () => {
    const { f } = flat();
    const count = (c: FieldCondition) => items(table(f, make(f, 'rooms', [c]))).length;
    expect(count({ field: 'number', op: 'is', value: 1.01 })).toBe(1);
    expect(count({ field: 'number', op: 'contains', value: 1.02 })).toBe(1);
  });

  it(`${T} 5: řazení podle místnosti bez sloupce Místnost výpis podhledů nedělí`, () => {
    const { f, kitchen, study } = flat();
    for (const roomId of [kitchen, study]) f.run('ceiling.create', { roomId });
    const fields = ['mark', 'text', 'amount'];
    const plain = make(f, 'ceilings', [], { fields });
    const sorted = make(f, 'ceilings', [], { fields, sortBy: 'room' });
    expect(table(f, plain).rows.length).toBeGreaterThan(0);
    expect(table(f, sorted).rows).toHaveLength(table(f, plain).rows.length);
  });
});
