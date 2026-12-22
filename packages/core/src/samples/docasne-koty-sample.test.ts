// Ukázka ?ukazka=docasne-koty: kus od každého druhu, každý má dočasnou kótu (STAV-interier, Dočasné kóty nábytku).
import { describe, expect, it } from 'vitest';
import { dimPiece, furnitureGaps } from '../furniture-dims/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka / docasne-koty', () => {
  it('dočasnou kótu má každá skříň, předmět, pracovní deska i sestava', () => {
    const m = buildSample(findSample('docasne-koty')!, sequentialIds());
    const ids = [m.cabinets, m.items, m.worktops, m.furnitureAssemblies].flatMap((r) => Object.keys(r));
    expect(ids.length).toBeGreaterThanOrEqual(18);
    for (const id of ids) {
      const p = dimPiece(m, id);
      expect(p && furnitureGaps(m, p).length, id).toBeGreaterThan(0);
    }
  });
});
