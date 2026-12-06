// AI scénář – nové pojetí schodišť, etapa K1a (navrh-schodiste-ai-2-rozhodnuti: U6 body 2 a 4, C1, C2, C5):
// jen JSON voláními zkušební schodiště Z1 po zónách (dvouramenné s mezipodestou, 18 × 172,2 × 275), čtení
// záměru a kostry, špendlík „podesta na +1,400“, nálezy s opravami a výběr opravy, úprava hranice zóny,
// zaměřené stávající schodiště mimo normu. AI nepočítá souřadnice stupňů – jen volí, připichuje a přepisuje.
import { describe, expect, it } from 'vitest';
import { z1Params } from '../testing/stair-z1.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-2 / 3';

interface Fix {
  command: string;
  args: Record<string, unknown>;
  effect: string;
}
interface Check {
  ok: boolean;
  findings: { key: string; text: string; fixes?: Fix[] }[];
}
interface Get {
  perFlight: number[];
  flights: { riser: number; going: number; treads: number }[];
  landings: { level: number; z: number }[];
  zones: { kind: string; outline?: unknown }[];
  steps?: { number: number; riser: number }[];
}

describe(`AI scénář: ${P} / stopa → kostra (K1a)`, () => {
  it(`${P}: Z1 po zónách, špendlík podesty, nálezy s opravami, hranice zóny, stávající schodiště`, () => {
    const c = start();
    const tool = (name: string) => must(c.ai.tools.find((t) => t.name === name));
    for (const name of ['stair.setFootprint', 'stair.setDivision', 'stair.setStep'])
      expect(tool(name).readOnly).toBe(false);
    for (const name of ['stair.get', 'stair.check']) expect(tool(name).readOnly).toBe(true);

    const [id] = c.ai.call<string[]>('stair.create', z1Params(c.storeyId));
    const get = (detail?: string) => c.ai.call<Get>('stair.get', { stairId: id, ...(detail && { detail }) });
    const findings = () => must(c.ai.call<Check[]>('stair.check', { stairId: id })[0]).findings;
    const steps = () => findings().filter((f) => f.key !== 'railing');

    // Kostra: jádro spočítalo 9 + 9 výšek, b = délka zóny / počet stupnic.
    expect(get().perFlight).toEqual([9, 9]);
    expect(get().flights.map((f) => [f.treads, f.riser, f.going])).toEqual([
      [8, 172.2, 275],
      [8, 172.2, 275],
    ]);
    expect(steps()).toEqual([]);
    // Dnešní odběratelé čtou totéž schodiště: stair.list má ramena, stupně a kontroly.
    const row = must(
      c.ai.call<{ runs: unknown[]; treads: unknown[]; landings: unknown[] }[]>('stair.list', {
        stairId: id,
      })[0],
    );
    expect([row.runs.length, row.treads.length, row.landings.length]).toEqual([2, 16, 1]);

    // „Mezipodestu dej na +1,400“: špendlík platí přesně, stopa se nepohne, kontrola řekne, co nevyšlo.
    c.ai.call('stair.setDivision', { stairId: id, landingLevels: [{ landing: 1, level: 1400 }] });
    expect(get().perFlight).toEqual([8, 10]);
    expect(get().landings[0]?.level).toBe(1400);
    expect(steps().map((f) => f.key)).toEqual(['step', 'tread', 'going', 'rise']);
    // AI opravu nevymýšlí – vybere z nabídnutých a zavolá ji.
    const fix = must(must(steps().find((f) => f.key === 'rise')).fixes?.find((f) => /dát na/.test(f.effect)));
    expect(fix).toMatchObject({
      command: 'stair.setDivision',
      effect: 'podestu 1 dát na 1377,8 mm nad nástupem (8 výšek po 172,2)',
    });
    c.ai.call(fix.command, fix.args);
    expect(steps().map((f) => f.key)).toEqual(['step', 'tread', 'slope', 'going']);
    // Zbylé nálezy: ramena 7 a 9 stupnic ve stejně dlouhých zónách – oprava „rameno zkrátit / prodloužit“.
    for (const f of must(must(steps().find((x) => x.key === 'going')).fixes).filter(
      (x) => x.command === 'stair.setFootprint',
    ))
      c.ai.call(f.command, f.args);
    expect(steps()).toEqual([]);
    expect(get().flights.map((f) => f.going)).toEqual([285, 285]);

    // Hranice podesty jde upravit, aniž se pohnou ramena (bod 4 uživatele).
    c.ai.call('stair.setFootprint', {
      stairId: id,
      zone: 2,
      outline: [
        { x: 2200, y: 0 },
        { x: 3500, y: 0 },
        { x: 3500, y: 2100 },
        { x: 2200, y: 2100 },
      ],
    });
    expect(get().flights.map((f) => f.going)).toEqual([285, 285]);

    // Stávající schodiště mimo normu (bod 2 uživatele): vlastní výšky stupňů, sada pravidel nic nehlásí.
    c.ai.call('stair.setStep', { stairId: id, step: 1, level: 210 });
    expect(must(get('steps').steps)[0]?.riser).toBe(210);
    expect(steps().map((f) => f.key)).toContain('rise');
    const quiet = must(c.ai.call<{ id: string; silent: boolean }[]>('stairRules.list').find((r) => r.silent));
    const typeId = must(c.ai.call<{ id: string }[]>('stairType.list')[0]).id;
    c.ai.call('stairType.update', { typeId, rulesId: quiet.id });
    expect(c.ai.call<Check[]>('stair.check')).toEqual([{ stairId: id, ok: true, findings: [] }]);
  });
});
