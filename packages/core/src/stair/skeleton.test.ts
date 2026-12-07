import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { DEFAULT_DIVISION, footprintError, type StairZone } from './footprint.ts';
import { resizeFlight } from './footprint-edit.ts';
import { skeletonLayout } from './skeleton-layout.ts';
import { stairSkeleton, type SkeletonInput, type StairSkeleton } from './skeleton.ts';

const N = 'navrh-schodiste-2';

/** Přímé rameno od bodu a ve směru +x / −x: šířka w napříč y. */
const flight = (x0: number, x1: number, y: number, w = 1000): StairZone => {
  const up = x1 > x0;
  return {
    kind: 'flight',
    left: [vec(x0, up ? y + w : y), vec(x1, up ? y + w : y)],
    right: [vec(x0, up ? y : y + w), vec(x1, up ? y : y + w)],
    risers: null,
  };
};
const rect = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  vec(x0, y0),
  vec(x1, y0),
  vec(x1, y1),
  vec(x0, y1),
];

/** Z1: dvouramenné s mezipodestou, výška 3100, ramena 1000 × 2200, zrcadlo 100, podesta 2100 × 1100. */
const Z1: StairZone[] = [
  flight(0, 2200, 0),
  { kind: 'landing', outline: rect(2200, 0, 3300, 2100), level: null },
  flight(2200, 0, 1100),
];

const input = (over: Partial<SkeletonInput> = {}): SkeletonInput => ({
  zones: Z1,
  division: DEFAULT_DIVISION,
  steps: {},
  bottom: 0,
  height: 3100,
  riserMax: 175,
  winderMethod: 'proportional',
  winderMin: 130,
  ...over,
});
const sk = (over: Partial<SkeletonInput> = {}): StairSkeleton => {
  const r = stairSkeleton(input(over));
  if (typeof r === 'string') throw new Error(r);
  return r;
};

describe(`${N} / 2.2: kostra ze stopy`, () => {
  it(`${N} / rozhodnutí C5: Z1 – 18 × 172,2 × 275, ramena 9 + 9, podesta po deváté výšce`, () => {
    const k = sk();
    expect(k.risers).toBe(18);
    expect(k.rise).toBeCloseTo(172.22, 2);
    expect(k.flights.map((f) => f.risers)).toEqual([9, 9]);
    expect(k.flights.map((f) => f.going)).toEqual([275, 275]);
    expect(k.landings[0]?.z).toBeCloseTo((3100 / 18) * 9, 6);
    expect(k.steps).toHaveLength(18);
  });

  it(`${N} / 2.4 bod 2: b = délka zóny / počet stupnic – stupně zónu vyplní přesně`, () => {
    const k = sk({ zones: [flight(0, 4250, 0)] });
    expect(k.flights[0]?.treads).toBe(17);
    expect(k.flights[0]?.going).toBeCloseTo(250, 9);
    expect(k.steps[16]?.front[0].x).toBeCloseTo(4000, 6);
    expect(k.flights[0]?.edges[17]?.[0].x).toBeCloseTo(4250, 6);
  });

  it(`${N} / 2.1 zásada (a): stopa je pevná – změna výšky jen přepočítá stupně v zóně, zóna se nepohne`, () => {
    const low = sk();
    const high = sk({ height: 3500 });
    expect(high.risers).toBe(20);
    expect(high.flights.map((f) => f.treads)).toEqual([9, 9]);
    expect(high.flights[0]?.going).toBeCloseTo(2200 / 9, 6);
    expect(high.flights[1]?.left).toEqual(low.flights[1]?.left);
    expect(high.landings[0]?.outline).toEqual(low.landings[0]?.outline);
  });

  it(`${N} / archicad E9: číslo výšky jde průběžně, devátá výška prvního ramene nemá stupnici (nášlap je podesta)`, () => {
    const k = sk();
    expect(k.steps.map((x) => x.number)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(k.steps[8]).toMatchObject({ number: 9, flight: 0, outline: null, going: null });
    expect(k.steps[8]?.z).toBeCloseTo(k.landings[0]?.z ?? 0, 9);
    expect(k.steps[9]).toMatchObject({ number: 10, flight: 1 });
    expect(k.steps[17]?.z).toBeCloseTo(3100, 9);
  });

  it(`${N} / archicad E7: flush – výstupní stupeň v úrovni podlahy má obrys a leží na konci zóny`, () => {
    const k = sk({ zones: [flight(0, 4500, 0)], division: { ...DEFAULT_DIVISION, top: 'flush' } });
    expect(k.flights[0]).toMatchObject({ risers: 18, treads: 18 });
    expect(k.steps[17]?.outline).not.toBeNull();
    expect(k.steps[17]?.z).toBeCloseTo(3100, 9);
    expect(k.flights[0]?.going).toBeCloseTo(250, 9);
  });

  it(`${N} / 2.4 bod 2: pevné b kratší než zóna – zbytek zóny je vodorovný (podesta), delší přečnívá a hlásí se`, () => {
    const short = sk({ zones: [flight(0, 5000, 0)], division: { ...DEFAULT_DIVISION, going: 280 } });
    expect(short.flights[0]?.going).toBeCloseTo(280, 9);
    expect(short.flights[0]?.over).toBe(0);
    expect(short.landings).toHaveLength(1);
    expect(short.landings[0]?.z).toBeCloseTo(3100, 9);
    const long = sk({ zones: [flight(0, 4000, 0)], division: { ...DEFAULT_DIVISION, going: 280 } });
    expect(long.flights[0]?.over).toBeCloseTo(17 * 280 - 4000, 6);
  });

  it(`${N} / 2.3 špendlíky: připíchnutá hrana stupně drží místo, stupně se dělí rovnoměrně mezi pevnými hranami`, () => {
    const k = sk({
      zones: [flight(0, 4250, 0)],
      steps: { 5: { level: null, riserLine: [vec(1200, -50), vec(1200, 1050)] } },
    });
    // Hrana výšky 5 = hrana k = 4: před ní 4 stupnice po 300, za ní 13 po (4250 − 1200) / 13.
    expect(k.steps[4]?.front[0].x).toBeCloseTo(1200, 6);
    expect(k.steps[0]?.going).toBeCloseTo(300, 6);
    expect(k.steps[10]?.going).toBeCloseTo(3050 / 13, 6);
    expect(k.flights[0]?.uniform).toBe(false);
  });

  it(`${N} / 2.4 bod 3: výstupní čára přímého ramene je v ose; zadané odsazení ji posune od okraje`, () => {
    expect(sk({ zones: [flight(0, 4250, 0)] }).flights[0]?.walk[0]).toEqual(vec(0, 500));
    const off = sk({
      zones: [flight(0, 4250, 0)],
      division: { ...DEFAULT_DIVISION, walkline: { from: 'right', offset: 300 } },
    });
    expect(off.flights[0]?.walk[0]?.y).toBeCloseTo(300, 9);
  });

  it(`${N} / 2.3: podesta „auto“ – do L čtverec z průsečíků okrajů, rovně obdélník, proti sobě chyba s vysvětlením`, () => {
    const up: StairZone = {
      kind: 'flight',
      left: [vec(2000, 1000), vec(2000, 3000)],
      right: [vec(3000, 1000), vec(3000, 3000)],
      risers: null,
    };
    const auto: StairZone = { kind: 'landing', outline: 'auto', level: null };
    const L = sk({ zones: [flight(0, 2000, 0), auto, up] });
    expect(L.landings[0]?.outline).toEqual([vec(2000, 0), vec(3000, 0), vec(3000, 1000), vec(2000, 1000)]);
    const straight = sk({ zones: [flight(0, 2000, 0), auto, flight(3000, 5000, 0)] });
    expect(straight.landings[0]?.outline).toEqual(rect(2000, 0, 3000, 1000));
    expect(stairSkeleton(input({ zones: [Z1[0] as StairZone, auto, Z1[2] as StairZone] }))).toMatch(
      /zadejte obrys/,
    );
  });

  it(`${N} / 2.3: stopa bez ramene, prohozené okraje a rozbíhavé okraje se odmítnou s vysvětlením`, () => {
    expect(footprintError([{ kind: 'landing', outline: rect(0, 0, 1, 1), level: null }])).toMatch(
      /aspoň jednu/,
    );
    const f = Z1[0] as StairZone & { kind: 'flight' };
    expect(footprintError([{ ...f, left: f.right, right: f.left }])).toMatch(/prohozené/);
    expect(footprintError([{ ...f, left: [vec(0, 1000), vec(2200, 1400)] }])).toMatch(/rovnoběžné/);
  });

  it(`${N} / archicad E3: délka ramene se mění od pevného konce, druhý konec se pohne (základ 25)`, () => {
    const f = Z1[0] as StairZone & { kind: 'flight' };
    expect(resizeFlight(f, 2475, 'start')).toMatchObject({ left: [vec(0, 1000), vec(2475, 1000)] });
    expect(resizeFlight(f, 1925, 'end')).toMatchObject({ right: [vec(275, 0), vec(2200, 0)] });
  });

  it(`${N} / 2.9: adaptér – rozvržení pro řez, 3D a zábradlí nese stupně kostry, osa obejde podestu U`, () => {
    const { layout, center } = skeletonLayout(sk(), null);
    expect(layout.runs.map((r) => [r.treads, r.risers, r.going, r.width])).toEqual([
      [8, 9, 275, 1000],
      [8, 9, 275, 1000],
    ]);
    expect(layout.treads).toHaveLength(16);
    expect(layout.landings).toHaveLength(1);
    expect(center).toEqual([vec(0, 500), vec(2800, 500), vec(2800, 1600), vec(0, 1600)]);
    expect(layout.runs.map((r) => r.segment)).toEqual([0, 2]);
  });
});
