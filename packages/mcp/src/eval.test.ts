import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CASES } from '../eval/cases.ts';
import { K2_CASES } from '../eval/cases-k2.ts';
import { K3_CASES } from '../eval/cases-k3.ts';
import { K4_CASES } from '../eval/cases-k4.ts';
import { runCase } from '../eval/run.ts';

const P = 'navrh-schodiste-2 / K0 (zkušební zadání)';
const dir = mkdtempSync(join(tmpdir(), 'bim-eval-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(`${P}: nástroje mostu stačí na sadu zadání (běh bez AI)`, () => {
  // Základní sada K0 má 10–15 zadání; etapy K2, K3… přidávají svá zadání navíc (rozhodl Code 116).
  it(`${P}: základní sada má 10–15 zadání s větou uživatele`, () => {
    const base = CASES.length - K2_CASES.length - K3_CASES.length - K4_CASES.length;
    expect(base).toBeGreaterThanOrEqual(10);
    expect(base).toBeLessThanOrEqual(15);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) expect(c.prompt.length).toBeGreaterThan(20);
  });

  it.each(CASES.map((c) => [c.id, c] as const))(`${P}: %s`, (_, c) => {
    const r = runCase(c, dir);
    expect(r.problems).toEqual([]);
  });
});
