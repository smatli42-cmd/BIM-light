// Opravy nálezů kontroly (navrh-schodiste-2 část 5.2, etapa K1a; kontrola kroku K1a): každá nabídnutá oprava je
// hotové volání příkazu, které jde provést – i u ramen se špendlíkem a u zabíhavého ramene. A výjimka stupně
// (připíchnutá hrana) jde se schodištěm při zrcadlení.
import { describe, expect, it } from 'vitest';
import { must, start } from '../../ai/scenario-helpers.ts';
import { z1Params } from '../../samples/stair-z1.ts';
import { goingFixes, overFixes } from '../../stair/fixes.ts';
import type { StairSkeleton } from '../../stair/skeleton-types.ts';
import type { StairRules } from '../../stair/types.ts';
import type { SkeletonFlight } from '../../stair/skeleton-types.ts';

const N = 'navrh-schodiste-2';

interface Fix {
  command: string;
  args: Record<string, unknown>;
  effect: string;
}
interface Check {
  findings: { key: string; fixes?: Fix[] }[];
}
type Ctx = ReturnType<typeof start>;
type Made = { c: Ctx; id: string };

const fixesOf = ({ c, id }: Made) =>
  must(c.ai.call<Check[]>('stair.check', { stairId: id })[0]).findings.flatMap((f) => f.fixes ?? []);
const effects = (m: Made) => fixesOf(m).map((f) => f.effect);

/** Každou nabídnutou opravu zkusí provést na čerstvě postaveném schodišti; vrátí ty, které příkaz odmítl. */
function refused(make: () => Made): string[] {
  return fixesOf(make()).flatMap((_, i) => {
    const m = make();
    const f = must(fixesOf(m)[i]);
    const r = m.c.ai.raw(f.command, f.args);
    return r.ok ? [] : [`${f.effect}: ${r.error?.message}`];
  });
}

/** Z1 po zónách a po něm volání stair.setDivision s danými parametry. */
const z1 =
  (...steps: Record<string, unknown>[]) =>
  (): Made => {
    const c = start();
    const [id = ''] = c.ai.call<string[]>('stair.create', z1Params(c.storeyId));
    for (const p of steps) c.ai.call('stair.setDivision', { stairId: id, ...p });
    return { c, id };
  };

describe(`${N} / 5.2: opravy nálezů jdou provést`, () => {
  it(`${N} / 5.2: Z1 se špendlíkem podesty – žádná nabídnutá oprava se neodmítne`, () => {
    const make = z1({ landingLevels: [{ landing: 1, level: 1400 }] });
    expect(fixesOf(make()).length).toBeGreaterThan(3);
    expect(refused(make)).toEqual([]);
  });

  it(`${N} / 5.2: jedno rameno připíchnuté – nabízí se i „o výšku“; všechna připíchnutá – jiný počet výšek ne`, () => {
    const one = z1({ flightRisers: [{ flight: 1, risers: 11 }] });
    expect(effects(one())).toEqual(expect.arrayContaining([expect.stringMatching(/^o výšku/)]));
    expect(refused(one)).toEqual([]);
    // Všechna ramena připíchnutá: jiný počet výšek celkem by se neměl kam rozdělit.
    const all = z1({
      flightRisers: [
        { flight: 1, risers: 11 },
        { flight: 2, risers: 7 },
      ],
    });
    expect(effects(all()).some((e) => /^o výšku/.test(e))).toBe(false);
    expect(effects(all())).toEqual(
      expect.arrayContaining([expect.stringMatching(/zrušit špendlík počtu výšek ramene 1/)]),
    );
    expect(refused(all)).toEqual([]);
  });

  it(`${N} / 5.2: pevné b delší než zóna – přímému rameni se nabídne prodloužení zóny, zabíhavému ne`, () => {
    // b 300: první rameno pojme 7 stupnic, na druhé zbude 9 – přečnívá o 500 mm.
    const straight = z1({ going: 300 });
    expect(effects(straight())).toEqual(
      expect.arrayContaining([expect.stringMatching(/zónu ramene 2 prodloužit o 500 mm/)]),
    );
    expect(refused(straight)).toEqual([]);
    // Zabíhavé rameno má okraje s lomy – délku mu zadat nejde, nabídne se jen přizpůsobení b.
    const flight = { index: 0, zone: 0, length: 3000, over: 40, winders: true } as SkeletonFlight;
    expect(overFixes('s', flight).map((f) => f.command)).toEqual(['stair.setDivision']);
    expect(overFixes('s', { ...flight, winders: false }).map((f) => f.command)).toEqual([
      'stair.setFootprint',
      'stair.setDivision',
    ]);
  });
});

describe('pravidla-interakce / přesun a kopie: výjimky stupňů jdou se schodištěm', () => {
  it(`${N} / 2.3: připíchnutá hrana stupně se při zrcadlení zrcadlí se stopou`, () => {
    const { c, id } = z1()();
    const riserLine = [
      { x: 600, y: 0 },
      { x: 600, y: 1000 },
    ];
    c.ai.call('stair.setStep', { stairId: id, step: 3, riserLine });
    const front = () =>
      must(
        c.ai
          .call<{ steps: { number: number; front: { x: number; y: number }[] }[] }>('stair.get', {
            stairId: id,
            detail: 'steps',
          })
          .steps.find((x) => x.number === 3),
      ).front;
    expect(front().map((p) => p.x)).toEqual([600, 600]);
    c.ai.call('selection.transform', { stairIds: [id], mirror: { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } } });
    expect(front().map((p) => p.x)).toEqual([600, 600]);
    expect(
      front()
        .map((p) => p.y)
        .sort((a, b) => a - b),
    ).toEqual([-1000, 0]);
  });
});

describe(`${N} / K1a-3: oprava délky ramene, která krok 2h + b nevyřeší, se nenabízí`, () => {
  const rules = { treadMin: 260, stepMin: 600, stepTarget: 630, stepMax: 650 } as StairRules;
  const flight = (going: number) =>
    ({
      index: 0,
      zone: 0,
      treads: 8,
      rise: 200,
      going,
      length: 8 * going,
      winders: false,
      pinned: false,
    }) as unknown as SkeletonFlight;
  const sk = (f: SkeletonFlight) => ({ flights: [f], risers: 9, height: 1800 }) as unknown as StairSkeleton;
  it(`${N} / K1a-3: h = 200, b = 270 (2h + b = 670) – „zkrátit“ na 260 by krok nevyřešil, nabídne o výšku více`, () => {
    const fx = goingFixes('s', sk(flight(270)), rules, true).map((f) => f.effect);
    expect(fx.some((e) => /zkrátit|prodloužit/.test(e))).toBe(false);
    expect(fx.some((e) => /o výšku více/.test(e))).toBe(true);
  });
  it(`${N} / K1a-3: b pod mezí (240) – prodloužení na treadMin se nabídne dál (vyřeší nález b)`, () => {
    const fx = goingFixes('s', sk(flight(240)), rules, true).map((f) => f.effect);
    expect(fx.some((e) => /prodloužit/.test(e))).toBe(true);
  });
});
