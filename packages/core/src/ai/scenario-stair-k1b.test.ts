// AI scénář – schodiště etapa K1b (navrh-schodiste-ai-2-rozhodnuti U6 body 1, 3, 4; C1, C4): totéž, co
// nástroj a úchopy myší, jedním příkazem z registru. Kreslení čárou = stair.create se zónami (každý klik konec
// ramene, podesta za ním); předvolba se uloží po zónách (footprintFrom zones); úprava hranice = stair.setFootprint.
import { describe, expect, it } from 'vitest';
import { itemRow, must, start, viewStyle } from './scenario-helpers.ts';

const P = 'navrh-schodiste-2 / 2.3';

interface Get {
  perFlight: number[];
  flights: { going: number }[];
  zones: { kind: string }[];
}

describe(`AI scénář: ${P} – nástroj a úpravy hranic (K1b)`, () => {
  it(`${P}: předvolba U uložená po zónách, rameno vedle ramene, podesta přes obě`, () => {
    const c = start();
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'U-landing',
      origin: { x: 0, y: 0 },
      height: 3000,
      footprintFrom: 'zones',
    });
    const s = must(c.ai.call<{ footprintFrom: string }[]>('stair.list', { stairId: id })[0]);
    expect(s.footprintFrom).toBe('zones');
    const get = c.ai.call<Get>('stair.get', { stairId: id });
    expect(get.zones.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
    expect(get.perFlight.reduce((a, b) => a + b, 0)).toBe(18);

    // Úchop konce ramene = stair.setFootprint s délkou ramene: začátek stojí, ostatní zóny také, b se natáhne.
    c.ai.call('stair.setFootprint', { stairId: id, zone: 1, length: 2800 });
    const after = c.ai.call<Get>('stair.get', { stairId: id });
    expect(after.flights[0]?.going).toBeGreaterThan(get.flights[0]?.going ?? 0);
    expect(after.zones[2]).toEqual(get.zones[2]);
  });

  it('navrh-schodiste-2 / 5.1: značka v půdorysu je nastavení stylu – AI ji přečte a změní jedním příkazem', () => {
    const c = start();
    const { styleId } = viewStyle(c);
    const value = (key: string, option: string) => itemRow(c, { styleId }, key).options[option]?.value;
    const symbol = () => [
      value('stair.breakLine', 'shape'),
      value('stair.walkLine', 'overLanding'),
      value('stair.label', 'content'),
      value('stair.numbers', 'which'),
      value('stair.numbers', 'numbering'),
      value('stair.upper', 'extent'),
    ];
    expect(symbol()).toEqual(['zigzag', false, 'flights', 'ends', 'building', 'whole']);
    c.ai.call('display.setItems', {
      styleId,
      items: {
        'stair.breakLine': { options: { shape: 'double' } },
        'stair.label': { options: { content: 'whole' } },
      },
    });
    expect(symbol()).toEqual(['double', false, 'whole', 'ends', 'building', 'whole']);
  });

  it('navrh-schodiste-2 / K1a-1: zábradlí na stopě po zónách vede po okraji ramen, i když jsou různě široká', () => {
    const c = start();
    const pt = (x: number, y: number) => ({ x, y });
    const footprint = [
      { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
      { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, 2400), pt(2200, 2400)] },
      { kind: 'flight', left: [pt(2200, 1100), pt(0, 1100)], right: [pt(2200, 2400), pt(0, 2400)] },
    ];
    const [id] = c.ai.call<string[]>('stair.create', { storeyId: c.storeyId, footprint, railings: 'none' });
    const [rid] = c.ai.call<string[]>('railing.createOnStair', { stairId: id, side: 'right' });
    const r = must(
      c.ai.call<{ path: { y: number }[]; offset: number }[]>('railing.list', { railingId: rid })[0],
    );
    // Vnější okraj širšího druhého ramene je na y = 2400 (zábradlí odsazené dovnitř o offset typu).
    expect(Math.max(...r.path.map((p) => p.y))).toBeGreaterThan(2400 - 200);
    expect(Math.max(...r.path.map((p) => p.y))).toBeLessThanOrEqual(2400);
  });
});
