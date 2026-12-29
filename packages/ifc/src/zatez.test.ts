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
const SLOW = { timeout: 60_000 };
/** Ukázky a semínka pro mezipaměti (dlouhá zkouška: `node tools/zatez.mjs --mezipameti`). */
const STALE = [
  ['krov-csn', 1],
  ['vikyr', 2],
  ['kuchyn', 3],
  ['teren', 4],
  ['okna-dvere', 5],
  ['strop-strecha', 6],
] as const;
/** Totéž pro změny, které nehýbou prvkem samým: typy, materiály, styly, nastavení, knihovna, podlaží. */
const STALE_DATA = [
  ['povrchy', 13],
  ['kuchyn', 14],
  ['teren', 15],
] as const;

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

  // Mezipaměti: po každém kroku, po Zpět i Znovu se kresby, výkazy a 3D rovnají výpočtu od začátku.
  const geometry = (name: string) => /^(wall|opening|selection|roof|slab|cabinet|storey|window)\./.test(name);
  it.each(STALE)('zkouška vydání 2: mezipaměti drží krok s modelem (%s, semínko %i)', SLOW, (key, seed) => {
    const { model } = bases.find((b) => b.key === key) as Base;
    const r = stressRun({ base: model, corpus, seed, steps: 12, stale: true, only: geometry });
    const { found, steps } = r;
    expect({ found, steps: found.length ? steps : [] }).toEqual({ found: [], steps: [] });
    expect(steps.length).toBeGreaterThan(1);
  });

  const data = (name: string) =>
    /^(\w*[tT]ype|material|hatch|style|viewStyle|project|settings|graphics|library|storey|view|profile|finish|room)\b/.test(
      name,
    );
  it.each(STALE_DATA)(
    'základ 4: změna typů a nastavení nenechá starý výsledek (%s, semínko %i)',
    SLOW,
    (key, seed) => {
      const { model } = bases.find((b) => b.key === key) as Base;
      const { found, steps } = stressRun({ base: model, corpus, seed, steps: 12, stale: true, only: data });
      expect({ found, steps: found.length ? steps : [] }).toEqual({ found: [], steps: [] });
      expect(steps.length).toBeGreaterThan(1);
    },
  );
});
