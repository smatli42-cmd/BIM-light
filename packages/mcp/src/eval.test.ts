import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CASES } from '../eval/cases.ts';
import { runCase } from '../eval/run.ts';

const P = 'navrh-schodiste-2 / K0 (zkušební zadání)';
const dir = mkdtempSync(join(tmpdir(), 'bim-eval-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(`${P}: nástroje mostu stačí na sadu zadání (běh bez AI)`, () => {
  it(`${P}: sada má 10–15 zadání s větou uživatele`, () => {
    expect(CASES.length).toBeGreaterThanOrEqual(10);
    expect(CASES.length).toBeLessThanOrEqual(15);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) expect(c.prompt.length).toBeGreaterThan(20);
  });

  it.each(CASES.map((c) => [c.id, c] as const))(`${P}: %s`, (_, c) => {
    const r = runCase(c, dir);
    expect(r.problems).toEqual([]);
  });
});
