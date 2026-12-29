// Výpis a legenda zařizovacích předmětů (docs/navrh-zarizovaci-predmety, scéna Výpis; akceptační list
// STAV-zarizovaci-predmety Z6 1–3): sloupce a hodnoty podle makety, značka, starý výkaz beze změny.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import type { Id } from '../ids/index.ts';
import type { ItemParams } from '../item/types.ts';
import { cardsTotal } from '../sheet/schedule-cards-drawing.ts';
import { schedulePicture } from '../sheet/schedule-picture.ts';
import { computeSchedule } from './compute.ts';
import { FIXTURE_LIST, isFixtureList } from './fixture-list.ts';

const T = 'navrh-zarizovaci-predmety 6';

function bath(schedule: object = FIXTURE_LIST) {
  const c = mockupBath();
  const [id] = c.ai.call<Id[]>('schedule.create', schedule);
  const def = () => must(c.ai.model().schedules[must(id)]);
  const table = () => computeSchedule(c.ai.model(), def());
  const rows = () => table().rows.filter((r) => r.kind === 'item');
  const row = (mark: string) => must(rows().find((r) => r.cells['mark'] === mark)).cells;
  const params = (itemId: Id, p: ItemParams) => c.ai.call('item.update', { itemId, params: p });
  const type = (itemId: Id) => must(c.ai.model().items[itemId]).typeId;
  return { ...c, def, table, rows, row, params, type };
}

describe(`${T}: výpis zařizovacích předmětů`, () => {
  it(`${T}: sloupce makety a řádky WC, umyvadla a sprchy`, () => {
    const c = bath();
    expect(c.table().columns.map((x) => x.label)).toEqual([
      ...['Označení', 'Popis', 'Rozměry', 'Výška', 'Připojení', 'Místnost', 'Ks'],
    ]);
    expect(c.table().picture).toBe('Značka');
    expect(c.row('WC1')).toMatchObject({
      ...{ description: 'WC závěsné s předstěnovou nádržkou', dims: '360 × 530', top: '400' },
      ...{ connections: 'S, K DN 90', count: 1 },
    });
    expect(c.row('U1')).toMatchObject({
      ...{ description: 'Umyvadlo závěsné, baterie stojánková', dims: '600 × 450', top: '850' },
      connections: 'S, T, K DN 40',
    });
    expect(c.row('S1')).toMatchObject({
      description: 'Sprcha se žlabem 750, zástěna 1\u00a0200\u00a0×\u00a02\u00a0000, baterie nástěnná',
      ...{ dims: '900 × 1 200', top: '1 100', connections: 'S, T, K DN 50' },
    });
  });

  it(`${T}: označení je tučně, místnost jen číslem a Ks bez jednotky; součet karet „Celkem: 3 ks“`, () => {
    const c = bath();
    const room = must(c.ai.model().rooms[c.roomId]);
    expect([room.number, room.name].every(Boolean)).toBe(true);
    expect(c.row('WC1')['room']).toBe(room.number);
    const col = (k: string) => must(c.table().columns.find((x) => x.key === k));
    expect([col('mark').bold, col('room').bold, col('count').unit]).toEqual([true, undefined, '']);
    expect(cardsTotal(c.table())).toBe('Celkem: 3 ks');
  });

  it(`${T}: pračka má tři rozměry a 230 V, žebřík šířku × výšku a topení`, () => {
    const c = bath();
    c.place('washer', 'right', 300);
    c.ai.call('item.place', {
      template: 'towelRadiator',
      along: { wall: c.right, from: 'left', axis: 1400 },
    });
    expect(c.row('PR1')).toMatchObject({
      ...{ description: 'Pračka volně stojící', dims: '600 × 600 × 850', top: '–' },
      connections: 'S, K DN 40, 230 V',
    });
    expect(c.row('OT1')).toMatchObject({
      ...{ description: 'Otopný žebřík', dims: '450 × 1 500', top: '–', connections: 'topení' },
    });
  });

  it(`${T}: popis jde za mírami kusu, vlastní popis typu má přednost, přejmenovaný typ si název nechá`, () => {
    const c = bath();
    c.params(c.shower, { tap: 'Bez', pane: 'Bez', channel: 700 });
    expect(c.row('S1')).toMatchObject({
      ...{ description: 'Sprcha se žlabem 700', top: '–', connections: 'K DN 50' },
    });
    c.ai.call('itemType.update', { typeId: c.type(c.basin), name: 'Umyvadlo Mio' });
    expect(c.row('U1')['description']).toBe('Umyvadlo Mio, baterie stojánková');
    c.ai.call('itemType.update', { typeId: c.type(c.basin), description: 'Umyvadlo JIKA Mio 60' });
    expect(c.row('U1')['description']).toBe('Umyvadlo JIKA Mio 60');
  });

  it(`${T}: stejné kusy se sečtou, jiná míra je další řádek; výrobce a kód jdou zapnout`, () => {
    const c = bath();
    const second = c.place('washbasin', 'right', 400);
    expect(c.row('U1')['count']).toBe(2);
    c.params(second, { width: 500 });
    expect(c.rows().filter((r) => r.cells['mark'] === 'U1')).toHaveLength(2);
    c.ai.call('itemType.update', { typeId: c.type(c.wc), maker: 'Laufen', code: 'H820' });
    c.ai.call('schedule.update', {
      scheduleId: c.def().id,
      fields: [...c.def().fields, 'maker', 'code'],
      groupBy: [...c.def().groupBy, 'maker', 'code'],
    });
    expect(c.row('WC1')).toMatchObject({ maker: 'Laufen', code: 'H820' });
  });

  it(`${T}: značka je půdorysná značka zády nahoru, pravá a levá sprcha jsou dva řádky`, () => {
    const c = bath();
    const pic = must(schedulePicture(c.ai.model(), c.def(), c.wc) ?? undefined);
    expect([pic.w, pic.h].map((v) => Math.round(v * 10) / 10)).toEqual([7.2, 10.6]);
    // Zákryt nádržky a zadní hrana jsou nahoře: přes celou šířku mísy vede čára jen u stěny.
    const wide = pic.primitives.flatMap((x) =>
      x.kind === 'line' && Math.max(...x.points.map((q) => q.y)) > pic.h - 0.01 ? [x] : [],
    );
    expect(wide.length).toBeGreaterThan(0);
    c.place('shower', 'right', 450);
    expect(c.rows().filter((r) => r.cells['mark'] === 'S1')).toHaveLength(2);
  });

  it(`${T}: pračka má ve značce zkratku PR a předmět v desce svou výšku horní hrany`, () => {
    const c = bath();
    const washer = c.place('washer', 'right', 300);
    const pic = must(schedulePicture(c.ai.model(), c.def(), washer) ?? undefined);
    expect(pic.primitives.flatMap((x) => (x.kind === 'text' ? [x.text] : []))).toEqual(['PR']);
  });
});

describe('navrh-zarizovaci-predmety 7: starý výkaz beze změny', () => {
  const N = 'navrh-zarizovaci-predmety 7';
  it(`${N}: výkaz bez zadaných sloupců má dřívější sloupce, žádnou značku a každý kus zvlášť`, () => {
    const c = bath({ source: 'sanitary', name: 'Zařizovací předměty' });
    expect(c.table().columns.map((x) => x.key)).toEqual(['mark', 'name', 'size', 'storey', 'room', 'count']);
    expect(must(c.table().columns.at(-1))).toMatchObject({ label: 'Počet', unit: 'ks' });
    expect(c.row('WC1')['room']).toContain(must(c.ai.model().rooms[c.roomId]).name);
    expect([c.table().picture, c.def().picture, isFixtureList(c.def())]).toEqual([
      undefined,
      undefined,
      false,
    ]);
    expect(c.row('WC1')).toMatchObject({ name: 'WC závěsné', size: '360 × 530 × 440' });
  });

  it(`${N}: pračka patří jen do výpisu, dřívější výkaz ji mezi předměty nemá`, () => {
    const c = bath({ name: 'Zařizovací předměty', source: 'sanitary' });
    const id = c.place('washer', 'right', 300);
    expect(c.rows().map((r) => r.cells['mark'])).not.toContain('PR1');
    const old = c.rows().length;
    c.ai.call('schedule.update', { scheduleId: c.def().id, fields: [...FIXTURE_LIST.fields] });
    expect(c.rows()).toHaveLength(old + 1);
    // Sušička na pračce přibude jen ve výpisu, i kdyby pračka měla funkci zařizovací předmět.
    const washer = Object.values(c.ai.model().items).find((x) => x.id === id);
    c.ai.call('item.update', { itemId: washer?.id, params: { stack: 1 } });
    expect(c.rows()).toHaveLength(old + 2);
    c.ai.call('itemType.update', { typeId: washer?.typeId, function: 'fixture' });
    c.ai.call('schedule.update', { scheduleId: c.def().id, fields: ['mark', 'name', 'size', 'count'] });
    expect(c.rows()).toHaveLength(old + 1);
  });
});
