import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { limited, projectsFor, testTargets, testWorkers, touchesUi } from './rychla-kontrola.mjs';

const T = 'postup-ci-prepinace / rychlá smyčka';

describe(`${T}: Stop hook vybírá kontroly podle změněných souborů`, () => {
  it(`${T} 1: změna jádra typuje všechny balíky, jiná změna jen svůj`, () => {
    expect(projectsFor(['packages/core/src/wall/geometry.ts'])).toHaveLength(4);
    expect(projectsFor(['apps/web/src/flags.ts', 'docs/STAV.md'])).toEqual(['apps/web']);
    expect(projectsFor(['docs/STAV.md'])).toEqual([]);
  });

  it(`${T} 1b: změna webu srovná i seznam příkazů v rozhraní; testy, e2e a jádro ne`, () => {
    expect(touchesUi(['apps/web/src/ui/WallInfo.tsx'])).toBe(true);
    const other = ['apps/web/src/ui/a.test.ts', 'apps/web/e2e/a.spec.ts', 'packages/core/src/index.ts'];
    expect(touchesUi(other)).toBe(false);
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

  it(`${T} 4: souběh je omezený – testy na polovině jader, typové kontroly nejvýš dvě naráz`, async () => {
    expect(testWorkers(16)).toBe(8);
    expect(testWorkers(7)).toBe(3);
    expect(testWorkers(1)).toBe(1);
    let running = 0;
    let most = 0;
    const job = (n) => async () => {
      most = Math.max(most, ++running);
      await new Promise((done) => setTimeout(done, 5));
      running--;
      return n;
    };
    expect(await limited([job(1), job(2), job(3)], 2)).toEqual([1, 2, 3]);
    expect(most).toBe(2);
  });
});
