// Příkazy nového pojetí schodišť (etapa K1a): stopa, dělení, špendlíky, výjimka stupně a kontrola s opravami.
import { describe, expect, it } from 'vitest';
import { must, start } from '../../ai/scenario-helpers.ts';
import { z1Params } from '../../samples/stair-z1.ts';

const N = 'navrh-schodiste-2';

interface Get {
  footprintFrom: string;
  zones: { zone: number; kind: string; left?: { x: number; y: number }[]; risers?: number | null }[];
  perFlight: number[];
  risers: number;
  flights: { risers: number; treads: number; riser: number; going: number; step: number; length: number }[];
  landings: { level: number; pinned: boolean }[];
  steps?: { number: number; riser: number; level: number; going: number | null }[];
  findings: number;
}
interface Fix {
  command: string;
  args: Record<string, unknown>;
  effect: string;
}
interface Check {
  stairId: string;
  ok: boolean;
  findings: { key: string; text: string; fixes?: Fix[] }[];
}

function z1() {
  const c = start();
  const [id] = c.ai.call<string[]>('stair.create', z1Params(c.storeyId));
  const get = (detail?: string) =>
    c.ai.call<Get>('stair.get', { stairId: id, ...(detail ? { detail } : {}) });
  const check = () => must(c.ai.call<Check[]>('stair.check', { stairId: id })[0]);
  /** Nálezy stupňů (bez zábradlí, které Z1 nemá). */
  const keys = () =>
    check()
      .findings.map((f) => f.key)
      .filter((k) => k !== 'railing');
  return { ...c, id: must(id), get, check, keys };
}

describe(`${N} / 3: stair.create se stopou, stair.get a stair.check`, () => {
  it(`${N} / rozhodnutí C1: stair.create › footprint uloží zóny, kostra 18 × 172,2 × 275, ramena 9 + 9, bez nálezů`, () => {
    const s = z1();
    const g = s.get();
    expect(g.footprintFrom).toBe('zones');
    expect(g.zones.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
    expect(g.perFlight).toEqual([9, 9]);
    expect(g.flights[0]).toMatchObject({ risers: 9, treads: 8, riser: 172.2, going: 275, step: 619.4 });
    expect(s.keys()).toEqual([]);
  });

  it(`${N} / 3 stair.get: detail steps vrátí každý stupeň s číslem, výškou, b a úrovní nášlapu`, () => {
    const steps = must(z1().get('steps').steps);
    expect(steps).toHaveLength(18);
    expect(steps[0]).toMatchObject({ number: 1, riser: 172.2, going: 275, level: 172.2 });
    expect(steps[8]).toMatchObject({ number: 9, going: null, level: 1550 });
  });

  it(`${N} / 2.1 zásada (a): stair.update › height nechá stopu na místě a kontrola vydá nález s opravami (archicad E15)`, () => {
    const s = z1();
    const before = s.get().zones;
    s.ai.call('stair.update', { stairId: s.id, height: 2900 });
    expect(s.get().zones).toEqual(before);
    expect(s.get().flights[0]).toMatchObject({ riser: 161.1, going: 275 });
    const step = must(s.check().findings.find((f) => f.key === 'step'));
    expect(step.text).toMatch(/2h \+ b = 597,2 mm/);
    expect(must(step.fixes).map((f) => f.effect)).toEqual([
      'rameno 1 prodloužit o 256 mm (8 × 307)',
      'rameno 2 prodloužit o 256 mm (8 × 307)',
      'o výšku méně: 17 výšek po 170,6 mm',
      'počet výšek dopočítat podle typu',
    ]);
  });

  it(`${N} / 3 stair.check: oprava je hotové volání – po zavolání nález zmizí a pohne se jen uchopený konec`, () => {
    const s = z1();
    s.ai.call('stair.update', { stairId: s.id, height: 2900 });
    for (const f of must(must(s.check().findings.find((x) => x.key === 'step')).fixes).slice(0, 2))
      s.ai.call(f.command, f.args);
    expect(s.keys()).toEqual([]);
    const z = s.get().zones;
    // Rameno 1 se prodloužilo u nástupu (konec u podesty drží), rameno 2 u výstupu.
    expect(must(z[0]?.left).map((p) => p.x)).toEqual([-256, 2200]);
    expect(must(z[2]?.left).map((p) => p.x)).toEqual([2200, -256]);
  });

  it(`${N} / 2.3 špendlíky: výška podesty 1400 – 8 + 10 výšek, nálezy „výšky se liší“ a „b se liší“ s opravami`, () => {
    const s = z1();
    s.ai.call('stair.setDivision', { stairId: s.id, landingLevels: [{ landing: 1, level: 1400 }] });
    const g = s.get();
    expect(g.perFlight).toEqual([8, 10]);
    expect(g.landings[0]).toMatchObject({ level: 1400, pinned: true });
    expect(g.flights.map((f) => f.riser)).toEqual([175, 170]);
    // b 314,3 / 244,4: krok mimo mez, druhé rameno pod nejmenší šířkou stupně, ramena nestejná.
    expect(s.keys()).toEqual(['step', 'tread', 'going', 'rise']);
    const rise = must(s.check().findings.find((f) => f.key === 'rise'));
    expect(must(rise.fixes).map((f) => f.effect)).toEqual([
      'podestu 1 dát na 1377,8 mm nad nástupem (8 výšek po 172,2)',
      'zrušit špendlík výšky podesty 1',
    ]);
    const cancel = must(must(rise.fixes)[1]);
    s.ai.call(cancel.command, cancel.args);
    expect(s.keys()).toEqual([]);
    expect(s.get().perFlight).toEqual([9, 9]);
  });

  it(`${N} / 2.3 špendlíky: počet výšek ramene – 10 + 8, součet zůstává 18 (archicad E9)`, () => {
    const s = z1();
    s.ai.call('stair.setDivision', { stairId: s.id, flightRisers: [{ flight: 1, risers: 10 }] });
    expect(s.get().perFlight).toEqual([10, 8]);
    expect(s.get().zones[0]?.risers).toBe(10);
    expect(s.keys()).toContain('going');
  });

  it(`${N} / rozhodnutí C2: špendlík, který nejde dodržet, příkaz odmítne; norma příkazu nebrání`, () => {
    const s = z1();
    const bad = s.ai.raw('stair.setDivision', {
      stairId: s.id,
      landingLevels: [{ landing: 1, level: 3200 }],
    });
    expect(bad.error?.message).toMatch(/nejde dodržet/);
    // 12 výšek po 258 mm normu hrubě porušuje – příkaz přesto projde a kontrola to jen ohlásí.
    expect(s.ai.raw('stair.setDivision', { stairId: s.id, risers: 12 }).ok).toBe(true);
    expect(s.keys()).toContain('riser');
  });

  it(`${N} / rozhodnutí C2: stávající schodiště – vlastní úrovně stupňů, sada „Stávající schodiště“ nehlásí nic`, () => {
    const s = z1();
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, level: 200 });
    s.ai.call('stair.setStep', { stairId: s.id, step: 2, level: 390 });
    const steps = must(s.get('steps').steps);
    expect(steps.slice(0, 3).map((x) => x.riser)).toEqual([200, 190, 169.4]);
    expect(s.keys()).toContain('rise');
    const rules = s.ai.call<{ id: string; silent: boolean }[]>('stairRules.list');
    const typeId = must(s.ai.call<{ id: string }[]>('stairType.list')[0]).id;
    s.ai.call('stairType.update', { typeId, rulesId: must(rules.find((r) => r.silent)).id });
    expect(s.check()).toMatchObject({ ok: true, findings: [] });
    s.ai.call('stair.setStep', { stairId: s.id, step: 1, level: null });
    expect(must(s.get('steps').steps)[0]?.riser).toBe(195);
  });

  it(`${N} / 3 stair.setFootprint: jedna zóna – délka od pevného konce; ostatní zóny se nepohnou`, () => {
    const s = z1();
    const before = s.get().zones;
    s.ai.call('stair.setFootprint', { stairId: s.id, zone: 3, length: 2475 });
    const z = s.get().zones;
    expect(z[0]).toEqual(before[0]);
    expect(z[1]).toEqual(before[1]);
    expect(must(z[2]?.left).map((p) => p.x)).toEqual([2200, -275]);
    expect(s.get().flights[1]?.going).toBeCloseTo(2475 / 8, 1);
    expect(s.ai.raw('stair.setFootprint', { stairId: s.id, zone: 9, length: 100 }).error?.message).toMatch(
      /neexistuje/,
    );
  });

  it(`${N} / rozhodnutí C1: stopa z čáry – stair.update s čárou ji vytvoří znovu, šířku stopy ze zón mění jen setFootprint`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
    });
    const get = () => c.ai.call<Get>('stair.get', { stairId: id });
    expect(get()).toMatchObject({ footprintFrom: 'line', perFlight: [18] });
    c.ai.call('stair.update', { stairId: id, width: 1200 });
    expect(Math.abs(must(get().zones[0]?.left)[0]!.y)).toBe(600);
    c.ai.call('stair.setFootprint', { stairId: id, zone: 1, length: 5100 });
    expect(get().footprintFrom).toBe('zones');
    expect(c.ai.raw('stair.update', { stairId: id, width: 1000 }).error?.message).toMatch(
      /stair.setFootprint/,
    );
  });

  it(`pravidla-interakce / přesun a kopie: stopa jde se schodištěm, zrcadlení prohodí levý a pravý okraj`, () => {
    const s = z1();
    s.ai.call('selection.move', { stairIds: [s.id], vector: { x: 1000, y: 500 } });
    expect(must(s.get().zones[0]?.left)[0]).toEqual({ x: 1000, y: 1500 });
    s.ai.call('selection.transform', { stairIds: [s.id], mirror: { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } } });
    // Po zrcadlení podle osy x je levý okraj prvního ramene bývalý pravý (y 500 → −500).
    expect(must(s.get().zones[0]?.left)[0]).toEqual({ x: 1000, y: -500 });
    expect(s.get().perFlight).toEqual([9, 9]);
    expect(s.keys()).toEqual([]);
  });
});
