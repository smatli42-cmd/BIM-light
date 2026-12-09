// Průzkum postupu 4.9 (měření): výpočet lead time bez sítě – nasazení „nasadí“ commity, které předchozí
// ještě nemělo; medián po dnech; před samostatným nasazením se počítá úspěšná CI.
import { describe, expect, it } from 'vitest';
import {
  batchLeads,
  deployRuns,
  fmt,
  leadTimes,
  median,
  percentile,
  repoOf,
  summarize,
} from './lead-time.mjs';

const MIN = 60_000;
const T0 = Date.parse('2026-12-09T10:00:00Z');

describe('průzkum postupu 4.9: lead time commit → web', () => {
  it('každý commit dostane první nasazení, které ho obsahuje; úkol = nejstarší commit dávky', () => {
    // Historie: a ← b ← c; nasazení na b (obsahuje a, b) a na c.
    const history = { b: ['a', 'b'], c: ['a', 'b', 'c'] };
    const authored = { a: T0, b: T0 + 10 * MIN, c: T0 + 30 * MIN };
    const newCommits = (sha, before) => {
      const seen = new Set(before.flatMap((s) => history[s]));
      return history[sha].filter((x) => !seen.has(x)).map((x) => ({ sha: x, authored: authored[x] }));
    };
    const deploys = [
      { sha: 'c', at: T0 + 50 * MIN },
      { sha: 'b', at: T0 + 20 * MIN },
    ];
    const got = leadTimes(deploys, newCommits);
    expect(got.map((c) => [c.sha, c.minutes])).toEqual([
      ['a', 20],
      ['b', 10],
      ['c', 20],
    ]);
    expect(batchLeads(got).map((b) => b.minutes)).toEqual([20, 20]);
    const [[day, row]] = summarize(got, deploys, [{ at: T0, conclusion: 'cancelled' }], T0);
    expect(day).toBe('2026-12-09');
    expect(row).toMatchObject({ leads: [20, 10, 20], deploys: 2, ci: { ok: 0, cancel: 1, fail: 0 } });
  });

  it('před prvním „Nasazení webu“ nasazovala web úspěšná CI', () => {
    const runs = [
      { name: 'CI', conclusion: 'success', at: 1, sha: 'x' },
      { name: 'CI', conclusion: 'cancelled', at: 2, sha: 'y' },
      { name: 'Nasazení webu po main', conclusion: 'success', at: 5, sha: 'z' },
      { name: 'CI', conclusion: 'success', at: 6, sha: 'z' },
    ];
    expect(deployRuns(runs).map((r) => r.sha)).toEqual(['z', 'x']);
  });

  it('medián, p90, formát a repozitář z adresy origin', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect([fmt(38), fmt(125), fmt(1500), fmt(NaN)]).toEqual(['38 min', '2 h 05', '1 d 1 h', '–']);
    expect(repoOf('https://github.com/smatli42-cmd/BIM-light.git')).toBe('smatli42-cmd/BIM-light');
    expect(repoOf('git@github.com:smatli42-cmd/BIM-light.git')).toBe('smatli42-cmd/BIM-light');
  });
});
