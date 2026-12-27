// Náhled běží v podsložce /BIM-light/nahled/ (navrh-rychlejsi-prace 2.2): cestu určuje sestavení, aplikace ji
// nesmí mít napsanou napevno – odkaz by z náhledu vedl na hlavní web.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SRC = 'apps/web/src';
const files = readdirSync(SRC, { recursive: true }).filter(
  (f) => /\.(ts|tsx|css)$/.test(f) && !/\.test\.tsx?$/.test(f),
);

const baseWith = async (value) => {
  vi.stubEnv('BIM_BASE', value);
  vi.resetModules();
  return (await import('../apps/web/vite.config.ts')).default.base;
};

describe('navrh-rychlejsi-prace 2.2: web v kořeni i v podsložce nahled', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('navrh-rychlejsi-prace 2.2: bez nastavení se sestaví pro hlavní web', async () => {
    expect(await baseWith(undefined)).toBe('/BIM-light/');
  });

  it('navrh-rychlejsi-prace 2.2: BIM_BASE sestaví náhled do podsložky', async () => {
    expect(await baseWith('/BIM-light/nahled/')).toBe('/BIM-light/nahled/');
  });

  it('postup-ci-prepinace 8: kanál pracovní verze má jen sestavení do /prace/, náhled stejného jména ne', async () => {
    const channel = async (base) => {
      await baseWith(base);
      return (await import('../apps/web/vite.config.ts')).default.define['import.meta.env.BIM_CHANNEL'];
    };
    expect(await channel('/BIM-light/prace/')).toBe('"prace"');
    expect(await channel('/BIM-light/nahled/prace/')).toBe('""');
    expect(await channel(undefined)).toBe('""');
  });

  it('navrh-rychlejsi-prace 2.2: aplikace nemá cestu webu napsanou napevno', () => {
    expect(files.length).toBeGreaterThan(100);
    const hard = [...files.map((f) => join(SRC, f)), 'apps/web/index.html'].filter((f) =>
      /['"`(=]\/BIM-light\b/.test(readFileSync(f, 'utf8')),
    );
    expect(hard).toEqual([]);
  });
});
