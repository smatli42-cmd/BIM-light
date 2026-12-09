import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flakyTests } from './e2e-flaky.mjs';

const T = 'fronta 70-1 / náhodně padající testy';

describe(`${T}: test, který prošel až napodruhé, se ohlásí`, () => {
  it(`${T} 1: flaky z vnořených skupin se najde, prošlý a padlý ne`, () => {
    const report = {
      suites: [
        {
          specs: [{ file: 'a.spec.ts', title: 'A', tests: [{ status: 'expected' }] }],
          suites: [
            {
              specs: [
                { file: 'b.spec.ts', title: 'B', tests: [{ status: 'flaky' }] },
                { file: 'c.spec.ts', title: 'C', tests: [{ status: 'unexpected' }] },
              ],
            },
          ],
        },
      ],
    };
    expect(flakyTests(report)).toEqual(['b.spec.ts › B']);
  });

  it(`${T} 2: CI zapisuje výsledky JSON a po testech v prohlížeči je projde`, () => {
    expect(readFileSync('apps/web/playwright.config.ts', 'utf8')).toContain("['json', { outputFile:");
    expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toContain('node tools/e2e-flaky.mjs');
  });
});
