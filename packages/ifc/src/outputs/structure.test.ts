// Stavba souboru IFC (docs/revize/2026-12-29-vystupy.md část 2): krátká verze pro CI, všechny ukázky pouští
// `node tools/kontrola-vystupu.mjs`.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { exportIfcReport } from '../index.ts';
import { ifcReader } from '../testing.ts';
import { structureProblems } from './structure.ts';
import type { Reader } from './volumes.ts';

let read: Reader;
beforeAll(async () => {
  read = await ifcReader();
});

describe('základy 1: stavba souboru IFC', () => {
  // strechy-s3 = místnosti v podkroví, schodiste-tenke-cary = podesta nulové hloubky, atika = oplechování.
  it.each(['strechy-s3', 'schodiste-tenke-cary', 'atika', 'mistnosti'])(
    'základy 1: ukázka %s – jeden rodič, typ a materiál, tělesa s objemem, Qto = těleso',
    (key) => {
      const s = findSample(key);
      if (!s) throw new Error(`chybí ukázka ${key}`);
      const m = buildSample(s, sequentialIds());
      const out = exportIfcReport(m);
      expect(out.skipped).toEqual([]);
      expect(structureProblems(m, out.text, read)).toEqual([]);
    },
  );
});
