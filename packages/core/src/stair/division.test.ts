import { describe, expect, it } from 'vitest';
import { apportion, divideStair, type DivisionInput } from './division.ts';
import { DEFAULT_DIVISION } from './footprint.ts';

const N = 'navrh-schodiste-2';

const input = (over: Partial<DivisionInput> = {}): DivisionInput => ({
  height: 3100,
  riserMax: 175,
  division: DEFAULT_DIVISION,
  flights: [
    { length: 2200, pin: null },
    { length: 2200, pin: null },
  ],
  landingPins: [],
  stepLevels: {},
  ...over,
});

describe(`${N} / 2.4: dělení stupňů`, () => {
  it(`${N} / 2.4 bod 1: n = nejmenší počet s h ≤ mez, h = H / n přesně`, () => {
    const d = divideStair(input());
    expect(d.risers).toBe(18);
    expect((d.levels[1] as number) - (d.levels[0] as number)).toBeCloseTo(3100 / 18, 9);
    expect(d.levels[18]).toBe(3100);
  });

  it(`${N} / 2.4 bod 1: zadaný počet výšek platí místo výpočtu`, () => {
    const d = divideStair(input({ division: { ...DEFAULT_DIVISION, risers: 20 } }));
    expect(d.risers).toBe(20);
    expect(d.perFlight).toEqual([10, 10]);
  });

  it(`${N} / 2.4 bod 2: výšky se mezi ramena rozdělí podle délek zón`, () => {
    const d = divideStair(
      input({
        flights: [
          { length: 3300, pin: null },
          { length: 1100, pin: null },
        ],
      }),
    );
    // 16 stupnic na 4400 mm → 12 + 4 (b 275 v obou ramenech).
    expect(d.treads).toEqual([12, 4]);
    expect(d.perFlight).toEqual([13, 5]);
  });

  it(`${N} / archicad E9: rameno s n výškami má n − 1 stupnic, součet ramen = celkem (18 = 9 + 9, ne „8; 9“)`, () => {
    const d = divideStair(input());
    expect(d.perFlight).toEqual([9, 9]);
    expect(d.treads).toEqual([8, 8]);
    expect(d.perFlight.reduce((a, b) => a + b, 0)).toBe(d.risers);
  });

  it(`${N} / archicad E9: lichý počet – stupeň navíc má první rameno`, () => {
    const d = divideStair(input({ division: { ...DEFAULT_DIVISION, risers: 17 } }));
    expect(d.perFlight).toEqual([9, 8]);
  });

  it(`${N} / archicad E7: napojení flush – poslední rameno má stupnic tolik co výšek (výstupní stupeň v úrovni podlahy)`, () => {
    const d = divideStair(input({ division: { ...DEFAULT_DIVISION, top: 'flush' } }));
    expect(d.risers).toBe(18);
    expect(d.treads[1]).toBe(d.perFlight[1]);
    expect(d.treads[0]).toBe((d.perFlight[0] as number) - 1);
  });

  it(`${N} / 2.3 špendlíky: počet výšek ramene platí, zbytek dostanou ostatní ramena`, () => {
    const d = divideStair(
      input({
        flights: [
          { length: 2200, pin: 10 },
          { length: 2200, pin: null },
        ],
      }),
    );
    expect(d.perFlight).toEqual([10, 8]);
  });

  it(`${N} / 2.3 špendlíky: výška podesty platí přesně – pod ní 8 výšek po 175, nad ní 10 po 170`, () => {
    const d = divideStair(input({ landingPins: [{ after: 1, level: 1400 }] }));
    expect(d.perFlight).toEqual([8, 10]);
    expect(d.levels[8]).toBeCloseTo(1400, 9);
    expect((d.levels[1] as number) - (d.levels[0] as number)).toBeCloseTo(175, 9);
    expect((d.levels[9] as number) - (d.levels[8] as number)).toBeCloseTo(170, 9);
    expect(d.notes).toEqual([]);
  });

  it(`${N} / 2.3 špendlíky: výška podesty mimo schodiště se vynechá a zapíše do poznámek`, () => {
    const d = divideStair(input({ landingPins: [{ after: 1, level: 3500 }] }));
    expect(d.perFlight).toEqual([9, 9]);
    expect(d.notes.map((n) => n.kind)).toEqual(['landingLevel']);
  });

  it(`${N} / rozhodnutí C2: vlastní úroveň stupně (zaměřené schodiště) – ostatní se rozdělí rovnoměrně mezi pevnými`, () => {
    const d = divideStair(input({ stepLevels: { 2: 400 } }));
    expect(d.levels[1]).toBeCloseTo(200, 9);
    expect(d.levels[2]).toBe(400);
    expect((d.levels[3] as number) - 400).toBeCloseTo((3100 - 400) / 16, 9);
  });

  it(`${N} / 2.4 bod 2: pevné b klade stupně po ramenech, zbytek dostane poslední rameno`, () => {
    const d = divideStair(input({ division: { ...DEFAULT_DIVISION, going: 300 } }));
    // Do 2200 mm se vejde 7 stupnic po 300; zbylých 9 jde do druhého ramene.
    expect(d.treads).toEqual([7, 9]);
  });

  it(`${N} / 2.4 bod 2: rozdělení úměrně vahám (největší zbytek, minimum každému)`, () => {
    expect(apportion(16, [2200, 2200], [0, 0])).toEqual([8, 8]);
    expect(apportion(5, [1, 1, 1], [0, 0, 0])).toEqual([2, 2, 1]);
    expect(apportion(2, [1, 100], [1, 1])).toEqual([1, 1]);
  });
});
