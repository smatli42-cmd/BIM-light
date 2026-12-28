// Každý dotaz z registru má v testech aspoň jedno volání (nález 42-1) – jinak se jeho rozbití nepozná.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../packages/core/src/index.ts';

const testFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === 'dist') return [];
    const path = join(dir, e.name);
    if (e.isDirectory()) return testFiles(path);
    return /\.(test|spec)\.(tsx?|mjs)$/.test(e.name) ? [path] : [];
  });

describe('základy 6, 15 (nález 42-1): dotazy v testech', () => {
  it('nález 42-1: každý dotaz z registru někdo v testech volá', () => {
    const text = ['packages', 'apps', 'tools']
      .flatMap(testFiles)
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const names = createCoreRegistry()
      .listQueries()
      .map((q) => q.name);
    expect(names.filter((n) => !text.includes(`'${n}'`))).toEqual([]);
  });
});
