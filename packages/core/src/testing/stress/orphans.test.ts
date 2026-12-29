// Mazání (úkol 2026-12-29): po smazání prvku, na kterém něco visí, nezůstane nikde odkaz na něj.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { orphans, removalProblems } from './orphans.ts';

describe('základ 1: smazaný prvek po sobě nenechá odkaz', () => {
  it.each(['dum', 'dum-podkrovi', 'skupiny', 'podhledy-zarizeni', 'krov'])(
    'základ 1: ukázka %s, několik prvků každého druhu',
    (key) => {
      expect(removalProblems(buildSample(findSample(key)!, sequentialIds()), 2)).toEqual([]);
    },
  );

  it('základ 1: kontrola odkaz ve složeném klíči i v hodnotě opravdu najde', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const id = Object.values(m.elements).find((e) => e.category === 'wall')!.id;
    const { [id]: _gone, ...elements } = m.elements;
    const found = orphans(m, { ...m, elements });
    expect(found).toContain('relations.*.relating.wallId');
    expect(found.length).toBeGreaterThan(2);
  });
});
