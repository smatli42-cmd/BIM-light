// AI scénář – zabíhavé stupně S4a (katalog-schodiste 7, 13, 14; ČSN 73 4130): jen JSON voláními předvolba
// do L se zabíhavými stupni, výsledek ve stair.list (jedno rameno, nejužší zabíhavý stupeň, kontrola ČSN,
// stupně s obrysem), přepnutí metody vyrovnání, lom na podestu a zpět, zábradlí po zabíhavém rameni,
// odmítnutí lomu, kam se zabíhavé stupně nevejdou.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'katalog-schodiste 14';

interface Row {
  id: string;
  corners: string[];
  winderMethod: string;
  runs: { treads: number; winders: boolean; narrowest: number | null }[];
  landings: unknown[];
  treads: { number: number; outline: unknown[] }[];
  checks: { key: string; ok: boolean; text: string }[];
}

describe(`AI scénář: ${P} / zabíhavé stupně S4a`, () => {
  it(`${P} / L se zabíhavými: rameno, nejužší stupeň ≥ 130, metoda, lom na podestu, zábradlí, odmítnutí`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-winders',
      origin: { x: 0, y: 0 },
      railings: 'both',
    });
    const row = () => must(c.ai.call<Row[]>('stair.list', { stairId: id })[0]);
    expect(row().corners).toEqual(['winders']);
    expect(row().runs).toHaveLength(1);
    expect(row().landings).toHaveLength(0);
    const run = must(row().runs[0]);
    expect(run.winders).toBe(true);
    expect(run.narrowest).toBeGreaterThanOrEqual(130);
    expect(row().treads).toHaveLength(run.treads);
    expect(row().checks.find((x) => x.key === 'winders')).toMatchObject({ ok: true });

    c.ai.call('stair.update', { stairId: id, winderMethod: 'developed' });
    expect(row().winderMethod).toBe('developed');

    c.ai.call('stair.update', { stairId: id, corners: ['landing'] });
    expect(row().landings).toHaveLength(1);
    c.ai.call('stair.update', { stairId: id, corners: ['winders'] });
    expect(row().landings).toHaveLength(0);

    const rails = c.ai.call<unknown[]>('railing.list');
    expect(rails).toHaveLength(2);

    const short = [
      { x: 0, y: 0 },
      { x: 300, y: 0 },
      { x: 300, y: 4000 },
    ];
    expect(() => c.ai.call('stair.update', { stairId: id, points: short, corners: ['winders'] })).toThrow(
      /zabíhavé/i,
    );
  });
});
