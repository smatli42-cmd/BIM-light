// Krátká zátěžová zkouška pro CI (docs/zatezova-zkouska.md): pevná semínka, náhodné příkazy nad ukázkami,
// po každém kroku náhled, Zpět, Znovu, celistvost a uložení, na konci půdorysy, řezy, výkazy, 3D a IFC.
// Je tady, protože export IFC jádro nezná. Najde-li něco, semínko zopakuje `node tools/zatez.mjs`.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../core/src/ids/index.ts';
import type { Model } from '../../core/src/model/types.ts';
import { buildSample, SAMPLES } from '../../core/src/samples/index.ts';
import { kindsScene } from '../../core/src/testing/kinds-scene.ts';
import { recordCorpus } from '../../core/src/testing/stress/corpus.ts';
import { crossProblems } from '../../core/src/testing/stress/cross.ts';
import { stressRun } from '../../core/src/testing/stress/run.ts';
import { exportIfcReport } from './index.ts';

/** Rychlé ukázky, které dají dohromady všechny oblasti (vzory volání se berou jen z nich). */
const FAST = [
  'krov-csn',
  'vikyr',
  'stresni-okna',
  'schodiste-atyp',
  'skupiny',
  'vykresy',
  'zaklady',
  'teren',
  'elektro',
  'povrchy',
  'kuchyn',
  'okna-dvere',
  'strop-strecha',
];
const SEEDS = 10;
const STEPS = 20;

interface Base {
  readonly key: string;
  readonly model: Model;
}

function inputs() {
  const corpus = new Map<string, unknown[]>();
  const bases: Base[] = [];
  recordCorpus(corpus, () => {
    bases.push({ key: 'druhy', model: kindsScene().model });
    for (const key of FAST) {
      const s = SAMPLES.find((x) => x.key === key);
      if (!s) throw new Error(`Ukázka ${key} neexistuje`);
      bases.push({ key, model: buildSample(s, sequentialIds()) });
    }
  });
  return { corpus, bases };
}

describe('revize 2026-12-24: zátěžová zkouška', () => {
  const { corpus, bases } = inputs();
  const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);

  it.each(seeds)('revize 2026-12-24: semínko %i nechá model v pořádku', { timeout: 60_000 }, (seed) => {
    const { key, model } = bases[seed % bases.length] as Base;
    const other = bases[(seed * 5) % bases.length] as Base;
    const outputs = [['IFC', exportIfcReport]] as const;
    const r = stressRun({ base: model, corpus, seed, steps: STEPS, outputs });
    const found = r.found.length ? r.found : crossProblems(r.model, other.model, r.steps, seed);
    expect({ key, found, steps: found.length ? r.steps : [] }).toEqual({ key, found: [], steps: [] });
    // Zkouška, která všechno odmítne, by nic nehlídala.
    expect(r.steps.length).toBeGreaterThan(3);
  });
});
