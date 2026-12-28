// Jádro si samo nebere čas (základ 13, nález 71-4): `new Date()` bez argumentu jen jako výchozí hodiny
// v paměťových platformách. Math.random, Date.now a performance hlídá ESLint.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ALLOWED = ['persistence/memory-archive.ts', 'persistence/memory-platform.ts'];
const ROOT = 'packages/core/src';

const sources = (dir = ROOT) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name).replaceAll('\\', '/');
    if (e.isDirectory()) return sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [path] : [];
  });

describe('základ 13 (nález 71-4): jádro si nebere čas samo', () => {
  const taking = sources()
    .filter((f) => /\bnew Date\(\s*\)|(?<!new )\bDate\(\s*\)/.test(readFileSync(f, 'utf8')))
    .map((f) => f.slice(ROOT.length + 1));

  it('základ 13: `new Date()` jen ve výchozích hodinách paměťových platforem', () => {
    expect(taking.filter((f) => !ALLOWED.includes(f))).toEqual([]);
  });

  it('základ 13: výjimky jsou pořád potřeba', () => {
    expect(ALLOWED.filter((f) => !taking.includes(f))).toEqual([]);
  });
});
