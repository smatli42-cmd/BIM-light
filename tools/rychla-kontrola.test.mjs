import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { projectsFor, testTargets } from './rychla-kontrola.mjs';

const T = 'postup-ci-prepinace / rychlá smyčka';

describe(`${T}: Stop hook vybírá kontroly podle změněných souborů`, () => {
  it(`${T} 1: změna jádra typuje všechny balíky, jiná změna jen svůj`, () => {
    expect(projectsFor(['packages/core/src/wall/geometry.ts'])).toHaveLength(4);
    expect(projectsFor(['apps/web/src/flags.ts', 'docs/STAV.md'])).toEqual(['apps/web']);
    expect(projectsFor(['docs/STAV.md'])).toEqual([]);
  });

  it(`${T} 2: soubor jádra → testy jeho složky; e2e a dokumenty se nepouštějí`, () => {
    const testsIn = (dir) => [`${dir}/a.test.ts`];
    expect(
      testTargets(
        [
          'packages/core/src/wall/geometry.ts',
          'packages/core/src/slab/x.test.ts',
          'apps/web/src/flags.ts',
          'apps/web/e2e/prepinace.spec.ts',
          'docs/STAV.md',
        ],
        testsIn,
      ),
    ).toEqual([
      'packages/core/src/wall/a.test.ts',
      'packages/core/src/slab/x.test.ts',
      'apps/web/src/flags.ts',
    ]);
  });

  it(`${T} 3: hook je zapsaný v .claude/settings.json jako Stop`, () => {
    const settings = JSON.parse(readFileSync('.claude/settings.json', 'utf8'));
    const cmd = settings.hooks.Stop[0].hooks[0].command;
    expect(cmd).toContain('tools/rychla-kontrola.mjs');
  });
});
