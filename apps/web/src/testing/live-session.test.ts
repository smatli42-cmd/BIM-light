// Zastaralé výsledky v běžícím programu (docs/revize/2026-12-29-zastarale-vysledky.md); dlouhý běh: LIVE_DO=…
import { SAMPLES, buildSample, sequentialIds, type Model } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { recordCorpus } from '../../../../packages/core/src/testing/stress/corpus.ts';
import { liveSession } from './live-session.tsx';

const N = 'základ 4: zastaralé výsledky';
const RUNS = [['vikyr', 1]] as const;

const corpus = new Map<string, unknown[]>();
const bases = new Map<string, Model>();
const env = (k: string) => process.env[k];
const keys = env('LIVE_KEYS')?.split(',') ?? RUNS.map(([k]) => k);
recordCorpus(corpus, () => {
  for (const s of SAMPLES) if (keys.includes(s.key)) bases.set(s.key, buildSample(s, sequentialIds()));
});
const long = Array.from(
  { length: Number(env('LIVE_DO') ?? 0) },
  (_, i) => [keys[i % keys.length]!, i + 1] as const,
);

describe(N, () => {
  it.each(long.length ? long : RUNS)('%s, semínko %i', { timeout: 600_000 }, (key, seed) => {
    const r = liveSession(bases.get(key)!, corpus, seed, Number(env('LIVE_KROKU') ?? 6));
    expect(r.problems).toEqual([]);
    if (!long.length) expect(r.steps.length).toBeGreaterThan(1);
  });
});
