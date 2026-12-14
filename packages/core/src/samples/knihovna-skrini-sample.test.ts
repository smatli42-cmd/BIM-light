// Scéna knihovny skříní (STAV-nabytek-knihovna SK 3–4): skříňka s troubou a dvě kopie z knihovny – každá
// s troubou v přihrádce a s odkazem na položku; typ trouby se nezdvojí (stejný obsah).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-nabytek-knihovna SK 3–4: scéna knihovna skříní', () => {
  it('STAV-nabytek-knihovna SK 3–4: tři skříňky s odkazem na knihovnu, v každé trouba, jeden typ trouby', () => {
    const m = buildSample(findSample('knihovna-skrini')!, sequentialIds());
    const cabs = Object.values(m.cabinets);
    expect(cabs).toHaveLength(3);
    expect(cabs.every((c) => c.library?.name === 'Spodní 60 trouba')).toBe(true);
    expect(cabs.map((c) => Object.values(m.items).filter((i) => i.host?.cabinetId === c.id).length)).toEqual([
      1, 1, 1,
    ]);
    expect(Object.values(m.itemTypes).filter((t) => t.source.template === 'oven')).toHaveLength(1);
    expect(new Set(cabs.map((c) => c.mark)).size).toBe(3);
    expect(checkIntegrity(m, { errorsOnly: true })).toEqual([]);
  });
});
