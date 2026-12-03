// Hlídač společného základu prohlížečových testů (revize 67-1): každý soubor testů bere `test` ze
// `e2e/base.ts`, který po testu selže při chybě stránky. Přímý import z '@playwright/test' by hlídání obešel.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = 'apps/sandbox/e2e';
const specs = readdirSync(DIR).filter((f) => f.endsWith('.spec.ts'));

describe('revize 67-1: prohlížečové testy hlídají chyby stránky', () => {
  it('revize 67-1: žádný soubor testů neimportuje test přímo z @playwright/test', () => {
    expect(specs.length).toBeGreaterThan(100);
    const direct = specs.filter((f) => /from '@playwright\/test'/.test(readFileSync(join(DIR, f), 'utf8')));
    expect(direct).toEqual([]);
  });

  it('revize 67-1: každý soubor testů bere test ze společného základu', () => {
    const missing = specs.filter(
      (f) => !/import \{[^}]*\btest\b[^}]*\} from '\.\/base\.ts'/.test(readFileSync(join(DIR, f), 'utf8')),
    );
    expect(missing).toEqual([]);
  });
});
