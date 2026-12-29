// Neměnnost stavby (úkol 2026-12-29): po posunu, otočení a zrcadlení celé stavby zůstanou plochy, objemy, počty kusů,
// napojení stěn a hostitelé stejné. Celé ukázky se pouštějí místně; tady jen ty, na kterých se chyba našla.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { loadTestKernel } from '../solid-kernel.ts';
import { MOTIONS, motionProblems } from './invariance.ts';

describe('základ 25: celá stavba se pohybem nemění', () => {
  beforeAll(async () => void (await loadTestKernel()));

  // Schodiště s podestou (otvor ve stropě se rozpadl na dva) a základy (boky pasů po otočení narostly).
  // Podhled v podkroví: zlom na hřebeni natočeného domu narostl o 9 cm.
  describe.each(['schodiste-u-znacka', 'zaklady-kontrola', 'podhledy-podkrovi'])('%s', (key) => {
    const m = buildSample(findSample(key)!, sequentialIds());
    it.each(MOTIONS)('základ 25: %s nezmění výkazy ani vazby', (_label, command, params) => {
      expect(motionProblems(m, command, params)).toEqual([]);
    });
  });
});
