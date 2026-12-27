// Scéna rychle-skladani (pokyn uživatele 2026-12-27): R1 je prázdná a nedělená, R2 má čtyři stejné sloupce.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { laidSpaces } from '../cabinet/spaces.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'pokyn uživatele 2026-12-27 / rychlé skládání, ukázka';

describe(P, () => {
  const m = buildSample(findSample('rychle-skladani')!, sequentialIds());
  const spaces = (mark: string) => laidSpaces(Object.values(m.cabinets).find((c) => c.mark === mark)!).spaces;

  it(`${P}: prázdná skříň a vedle ní souměrně složená, nic do sebe nenaráží`, () => {
    expect(spaces('R1').map((s) => [s.panel.shelves, s.panel.front])).toEqual([[0, 'none']]);
    expect(spaces('R2').map((s) => s.panel.shelves)).toEqual([2, 2, 2, 0]);
    expect(new Set(spaces('R2').map((s) => (s.rect.x1 - s.rect.x0).toFixed(2))).size).toBe(1);
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
  });
});
