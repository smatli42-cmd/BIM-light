import { describe, expect, it } from 'vitest';
import { FLAGS, MAX_FLAGS, flagProblems, parseFlags, type FeatureFlag } from './flags.ts';

const T = 'postup-ci-prepinace / přepínače';
const f = (name: string, until = '2026-12-31'): FeatureFlag => ({
  name,
  description: '',
  owner: 'test',
  until,
});

/** Dnešní den v Praze (CI běží v UTC; přepínač platí celý svůj poslední den). */
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });

describe(`${T}: seznam přepínačů v projektu`, () => {
  it(`${T} 1: žádný přepínač nepřekročil datum platnosti, je jich nejvýš ${MAX_FLAGS}, jména sedí`, () => {
    expect(flagProblems(FLAGS, today)).toEqual([]);
  });
});

describe(`${T}: kontrola seznamu`, () => {
  it(`${T} 2: prošlé datum je problém, poslední den ještě ne`, () => {
    expect(flagProblems([f('nova-srafa', '2026-12-09')], '2026-12-09')).toEqual([]);
    expect(flagProblems([f('nova-srafa', '2026-12-09')], '2026-12-10')[0]).toContain('platil do 2026-12-09');
  });

  it(`${T} 3: víc než ${MAX_FLAGS} přepínačů, duplicita a špatné jméno jsou problém`, () => {
    const many = Array.from({ length: MAX_FLAGS + 1 }, (_, i) => f(`p${i}`));
    expect(flagProblems(many, '2026-12-09')).toHaveLength(1);
    expect(flagProblems([f('a'), f('a')], '2026-12-09')).toHaveLength(1);
    expect(flagProblems([f('Nova_Srafa')], '2026-12-09')).toHaveLength(1);
  });
});

describe(`${T}: adresa ?flags=`, () => {
  const known = [f('nova-srafa'), f('rez-2')];

  it(`${T} 4: čárkou oddělená jména, velikost písmen nevadí, neznámá jména zvlášť`, () => {
    const r = parseFlags('?ukazka=dum&flags=Nova-Srafa,,preklep', known);
    expect([...r.on]).toEqual(['nova-srafa']);
    expect(r.unknown).toEqual(['preklep']);
  });

  it(`${T} 5: bez parametru nic nezapnuto; parametr dvakrát se sečte`, () => {
    expect(parseFlags('?ukazka=dum', known).on.size).toBe(0);
    expect([...parseFlags('?flags=nova-srafa&flags=rez-2', known).on]).toEqual(['nova-srafa', 'rez-2']);
  });
});
