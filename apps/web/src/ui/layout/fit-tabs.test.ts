import { describe, expect, it } from 'vitest';
import { fitTabs, shareWidths, stripShares } from './fit-tabs.ts';

const base = { min: 126, cap: 230, gap: 4 };

describe('navrh-revize-rozhrani / R2: záložky přes celé okno', () => {
  it('vejdou se všechny → celé názvy', () => {
    const r = fitTabs({ ...base, natural: [80, 120, 100], active: 0, avail: 1000 });
    expect(r.shown).toEqual([0, 1, 2]);
    expect(r.widths).toEqual([80, 120, 100]);
  });
  it('dlouhý název má nejvýš strop šířky', () => {
    const r = fitTabs({ ...base, natural: [400], active: 0, avail: 1000 });
    expect(r.widths).toEqual([230]);
  });
  it('málo místa → zužují se, nejníž na 10,5 rem; aktivní se nezužuje', () => {
    const r = fitTabs({ ...base, natural: [220, 220, 220], active: 1, avail: 3 * 4 + 126 * 2 + 220 });
    expect(r.shown).toEqual([0, 1, 2]);
    expect(r.widths[1]).toBe(220);
    expect(r.widths[0]).toBeGreaterThanOrEqual(126);
    expect(r.widths[2]).toBeGreaterThanOrEqual(126);
  });
  it('10+ záložek → zbytek od konce do „+N“, aktivní zůstane vidět a čitelná', () => {
    const natural = Array.from({ length: 12 }, () => 200);
    const r = fitTabs({ ...base, natural, active: 11, avail: 900 });
    expect(r.shown).toContain(11);
    expect(r.shown.length).toBeLessThan(12);
    expect(Math.min(...r.widths)).toBeGreaterThanOrEqual(126);
    const used = r.widths.reduce((a, b) => a + b + 4, 0);
    expect(used).toBeLessThanOrEqual(900);
  });

  it('navrh-revize-rozhrani / R2: okno s málo záložkami si vezme jen svou šířku, zbytek dostane druhé okno', () => {
    expect(shareWidths([100, 2000], 1000)).toEqual([100, 900]);
    expect(shareWidths([2000, 2000], 1000)).toEqual([500, 500]);
    expect(shareWidths([100, 200], 1000)).toEqual([100, 200]);
  });
});

describe('navrh-revize-rozhrani / R2 (připomínka, snímek 11): šířku dostává záložka, ne okno', () => {
  it('okno s krátkými názvy nedostane méně, než potřebuje – zkracují se nejdelší ve druhém okně', () => {
    const groups = [
      { natural: [90, 90, 90], active: 0 },
      { natural: [300, 300, 300], active: 0 },
    ];
    const total = 3 * 94 + 230 + 2 * 180 + 3 * 4;
    const shares = stripShares(groups, { ...base, total });
    expect(shares[0]).toBe(3 * 94);
    const fit = fitTabs({ ...groups[1]!, ...base, avail: shares[1]! });
    expect(fit.shown).toEqual([0, 1, 2]);
    expect(Math.min(...fit.widths)).toBeGreaterThanOrEqual(126);
  });
  it('nevejde-li se nic ani na nejmenší šířku, dělí se lišta mezi okna jako dřív', () => {
    const groups = [
      { natural: Array(10).fill(200), active: 0 },
      { natural: [100], active: 0 },
    ];
    const shares = stripShares(groups, { ...base, total: 800 });
    expect(shares[1]).toBe(104);
    expect(shares[0]).toBeCloseTo(696);
  });
});
