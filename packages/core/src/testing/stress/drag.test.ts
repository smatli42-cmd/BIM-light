// Tah stěny počítá znovu jen dotčené (docs/revize/2026-12-29-rychlost-a-zbytek.md): výsledek musí být do písmene
// stejný jako od začátku. Ukázky pokrývají vršek stěny na strop, střechu, vikýř, schodiště a kopie skupin.
// Dlouhý běh přes všechny ukázky se pouští místně.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { blockHouse } from '../block-house.ts';
import { loadTestKernel } from '../solid-kernel.ts';
import { dragRun } from './drag.ts';

describe('základ 4: tah po krocích dá totéž co výpočet od začátku', () => {
  beforeAll(async () => void (await loadTestKernel()));

  it.each([
    ['vikyr', 3],
    ['skupiny-schodiste', 2],
    ['skupiny', 2],
    ['schodiste-konstrukce', 5],
    ['deska-sleduje-steny', 4],
    ['steny-pasy', 1],
  ])('základ 4: náhodné tahy a Zpět na ukázce %s', (key, seed) => {
    const r = dragRun(buildSample(findSample(key)!, sequentialIds()), seed, { drags: 3, moves: 2 });
    expect(r.problems).toEqual([]);
    expect(r.steps).toBeGreaterThan(4);
  });

  it.each([1, 4, 13])('základ 4: náhodné tahy v domě o víc podlažích (semínko %i)', (seed) => {
    const r = dragRun(blockHouse({ flats: 1, storeys: 2 }), seed, { drags: 3, moves: 2 });
    expect(r.problems).toEqual([]);
    expect(r.steps).toBeGreaterThan(4);
  });
});
