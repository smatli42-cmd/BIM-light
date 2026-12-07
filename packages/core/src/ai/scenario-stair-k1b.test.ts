// AI scénář – schodiště etapa K1b (navrh-schodiste-ai-2-rozhodnuti U6 body 1, 3, 4; C1, C4): totéž, co
// nástroj a úchopy myší, jedním příkazem z registru. Kreslení čárou = stair.create se zónami (každý klik konec
// ramene, podesta za ním); předvolba se uloží po zónách (footprintFrom zones); úprava hranice = stair.setFootprint.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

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
    const q = c.ai.call<{ styleId: string; symbol: { breakLine: string; label: string } }>(
      'style.stairSymbol',
      {},
    );
    expect(q.symbol).toEqual({
      breakLine: 'zigzag',
      walkOverLanding: false,
      label: 'flights',
      numbers: 'ends',
    });
    c.ai.call('style.setStairSymbol', { styleId: q.styleId, breakLine: 'double', label: 'whole' });
    const after = c.ai.call<typeof q>('style.stairSymbol', { styleId: q.styleId });
    expect(after.symbol).toMatchObject({ breakLine: 'double', label: 'whole', numbers: 'ends' });
  });
});
