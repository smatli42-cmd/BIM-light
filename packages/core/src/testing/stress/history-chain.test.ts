// Zpět, Znovu, zkouška nanečisto a dávka AI (úkol 2026-12-29): model se vrátí do písmene, odmítnutý příkaz ho nezmění.
// Dlouhý běh přes všechny ukázky se pouští místně (315 ukázek, přes 1 800 kroků bez nálezu).
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { loadTestKernel } from '../solid-kernel.ts';
import { recordCorpus } from './corpus.ts';
import { historyChain } from './history-chain.ts';

describe('základ 6: Zpět a Znovu vrátí model do písmene', () => {
  beforeAll(async () => void (await loadTestKernel()));

  it.each([
    ['dum', 3],
    ['krov', 11],
    ['deleni-steny', 5],
  ])('základ 6: náhodné příkazy a dávky AI na ukázce %s', (key, seed) => {
    const corpus = new Map<string, unknown[]>();
    const built: Model[] = [];
    recordCorpus(corpus, () => built.push(buildSample(findSample(key)!, sequentialIds())));
    const r = historyChain(built[0]!, corpus, seed, 12);
    expect(r.problems).toEqual([]);
    expect(r.steps).toBeGreaterThan(0);
    expect(r.refused).toBeGreaterThan(0);
  });
});
