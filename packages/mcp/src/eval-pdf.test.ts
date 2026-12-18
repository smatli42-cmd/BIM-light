import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runPdfCase } from '../eval/cases-pdf.ts';

const P = 'navrh-pdf-podklad 9 / PM4 (eval)';
const dir = mkdtempSync(join(tmpdir(), 'bim-eval-pdf-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(`${P}: pult z výkresu PDF jen nástroji mostu (běh bez AI)`, () => {
  it(`${P}: tabulka „co jsem přečetl“ – pohledy, díly z legendy, přepsaná kóta jako otázka; pult do 5 mm nejvýš ve třech kolech`, async () => {
    const r = await runPdfCase(dir);
    expect(r.problems).toEqual([]);
    expect(r.read?.views.map((v) => [v.kind, v.title, v.scale])).toEqual([
      ['plan', 'PUDORYS 1:25', 25],
      ['elevation', 'POHLED ZEPREDU 1:25', 25],
    ]);
    expect(r.read?.parts.map((x) => x.name)).toEqual(['Deska', 'Bok', 'Lamela']);
    expect(r.read?.sizes['R2']).toMatchObject({ '3000 × 25': 1, '18 × 725': 2, '20 × 650': 14 });
    expect(r.read?.questions[0]).toMatch(/^R1: kóta 2 000 měří 1 950/);
    expect(r.rounds).toBeGreaterThanOrEqual(1);
    expect(r.rounds).toBeLessThanOrEqual(3);
    expect(Math.max(...Object.values(r.maxDev))).toBeLessThanOrEqual(5);
    expect(r.calls).toContain('pdf_compare');
  });
});
