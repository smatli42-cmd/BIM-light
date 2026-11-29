import { describe, expect, it, vi } from 'vitest';
import { findSample } from '@bim-light/core';
import { sampleFromUrl } from './open.ts';

const T = 'pokyn uživatele 2026-11-29 / odolnost';

describe(`${T}: ukázka z adresy nezasekne start`, () => {
  it(`${T}: bez ?ukazka → prázdný projekt bez hlášky`, () => {
    expect(sampleFromUrl('')).toEqual({});
  });

  it(`${T}: neznámá ukázka → hláška a prázdný projekt`, () => {
    const r = sampleFromUrl('?ukazka=neexistuje');
    expect(r.model).toBeUndefined();
    expect(r.problem).toContain('neexistuje');
  });

  it(`${T}: ukázka, která selže při stavbě → hláška a prázdný projekt`, () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = sampleFromUrl('?ukazka=dum', findSample, () => {
      throw new Error('wall.create: neplatná délka');
    });
    expect(r.model).toBeUndefined();
    expect(r.problem).toContain('nepodařilo postavit');
    expect(r.problem).toContain('wall.create');
  });
});
