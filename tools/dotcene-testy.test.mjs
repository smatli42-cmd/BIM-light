import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { affected, orAll, report, SDILENY } from './dotcene-testy.mjs';

const T = 'postup-ci-prepinace 10 / dotčené testy';

const REPO = {
  'packages/core/src/index.ts': "export * from './wall/index.ts';\nexport * from './roof/index.ts';",
  'packages/core/src/wall/index.ts':
    "export { wall } from './wall.ts';\nexport type { W } from './types.ts';",
  'packages/core/src/wall/wall.ts':
    "import { len } from '../geometry/len.ts';\nimport type { W } from './types.ts';\nexport const wall = () => len;",
  'packages/core/src/wall/types.ts': 'export interface W { a: 1 }',
  'packages/core/src/wall/wall.test.ts': "import { wall } from '../index.ts';",
  'packages/core/src/geometry/len.ts': 'export const len = 1;',
  'packages/core/src/roof/index.ts': "export * from './roof.ts';",
  'packages/core/src/roof/roof.ts': 'export function roof() {}',
  'packages/core/src/roof/roof.test.ts': "import { roof } from '../index.ts';",
  'packages/core/src/all/all.ts': "import { roof } from '../index.ts';\nexport const all = roof;",
  'packages/core/src/all/house.ts': "import { all } from './all.ts';\nexport const house = all;",
  'packages/core/src/house/house.test.ts': "import { house } from '../all/house.ts';",
  'packages/core/src/house/all.test.ts': "import { all } from '../all/all.ts';",
  'packages/mcp/src/most.test.ts': '',
  'apps/web/src/a.ts': "import { b } from './b.ts';\nexport const a = b;",
  'apps/web/src/b.ts': "import { c } from './c.ts';\nexport const b = c;",
  'apps/web/src/c.ts': "import { wall } from '@bim-light/core';\nexport const c = wall;",
  'apps/web/src/a.test.ts': "import { a } from './a.ts';",
  'apps/web/src/disk.test.ts': "import { readFileSync } from 'node:fs';",
  'apps/web/src/help/pages.ts': 'export const pages = 1;',
  'apps/web/src/help/pages.test.ts': "import { pages } from './pages.ts';",
  'apps/web/src/start.ts': 'run();',
  'apps/web/index.html': '',
  'apps/web/src/a.css': '',
  'apps/web/e2e/x.spec.ts': '',
  'tools/hlidac.test.mjs': '',
  'docs/napoveda/stena.md': '',
  'docs/STAV.md': '',
  'package.json': '{}',
};
const ALWAYS = ['apps/web/src/disk.test.ts', 'packages/mcp/src/most.test.ts', 'tools/hlidac.test.mjs'];
const pick = (changed, more = {}, before = {}) => {
  const repo = { ...REPO, ...more };
  return affected({
    files: Object.keys(repo),
    changed: [changed].flat(),
    read: (f) => repo[f],
    exportsOf: () => ({ '.': './src/index.ts' }),
    before: (f) => before[f],
  });
};
/** Vybrané testy navíc k těm, které běží vždy. */
const extra = (changed, more) => {
  const { tests } = pick(changed, more);
  expect(tests).toEqual(expect.arrayContaining(ALWAYS));
  return tests.filter((t) => !ALWAYS.includes(t)).sort();
};

describe(T, () => {
  it(`${T}: rozcestník jádra nevede ke všemu – změna střechy nepustí test stěny`, () => {
    expect(extra('packages/core/src/roof/roof.ts')).toEqual([
      'packages/core/src/house/all.test.ts',
      'packages/core/src/roof/roof.test.ts',
    ]);
  });

  it(`${T}: v jádru nejvýš přes jeden další soubor, na webu jakkoli daleko`, () => {
    expect(extra('packages/core/src/geometry/len.ts')).toEqual(['packages/core/src/wall/wall.test.ts']);
    expect(extra('apps/web/src/c.ts')).toEqual(['apps/web/src/a.test.ts']);
  });

  it(`${T}: změněný test běží sám, změna typu a dokumentu nepustí nic navíc`, () => {
    expect(extra('packages/core/src/house/house.test.ts')).toEqual(['packages/core/src/house/house.test.ts']);
    expect(extra('packages/core/src/wall/types.ts')).toEqual([]);
    expect(extra(['docs/STAV.md', 'apps/web/e2e/x.spec.ts', 'apps/web/src/a.css'])).toEqual([]);
  });

  it(`${T}: nápověda pustí testy nápovědy, i když ji web čte přes glob`, () => {
    expect(extra('docs/napoveda/stena.md')).toEqual(['apps/web/src/help/pages.test.ts']);
  });

  it.each([
    'package.json',
    'package-lock.json',
    'packages/core/package.json',
    'tsconfig.base.json',
    'vitest.config.ts',
    'apps/web/vite.config.ts',
    '.nvmrc',
    '.github/workflows/ci.yml',
    'tools/rozdeleni-testu.mjs',
    'tools/dotcene-testy.mjs',
  ])(`${T}: změna nastavení %s = celá sada`, (file) => {
    expect(pick(file).all).toContain(file);
  });

  it(`${T}: nastavení testů načítá jen skripty, jejichž změna pustí celou sadu`, () => {
    const used = [...readFileSync('vitest.config.ts', 'utf8').matchAll(/'\.\/(tools\/[\w-]+\.mjs)'/g)];
    expect(used.length).toBeGreaterThan(2);
    for (const [, file] of used) expect(pick(file).all).toContain(file);
  });

  it(`${T}: sdílený základ, modul s účinkem při načtení, neznámý soubor a neznámý import = celá sada`, () => {
    const many = Object.fromEntries(
      Array.from({ length: SDILENY }, (_, i) => [
        `packages/core/src/s${i}/x.ts`,
        "import { len } from '../geometry/len.ts';",
      ]),
    );
    expect(pick('packages/core/src/geometry/len.ts', many).all).toContain('sdílený základ');
    expect(pick('apps/web/src/start.ts').all).toContain('při načtení');
    expect(pick('apps/web/index.html').all).toContain('index.html');
    const lost = { 'apps/web/src/z.ts': "import { q } from './neni.ts';" };
    expect(pick('apps/web/src/c.ts', lost).all).toContain('neni.ts');
  });

  it(`${T}: společná příprava testů (setupFiles) = celá sada`, () => {
    const setup = [...readFileSync('vitest.config.ts', 'utf8').matchAll(/'(packages\/[\w/-]+\.ts)'/g)];
    expect(setup).toHaveLength(3);
    for (const [, file] of setup) expect(pick(file, { [file]: '' }).all).toContain(file);
  });

  it(`${T}: kruh rozcestníků výběr nezacyklí; chyba výběru = celá sada`, () => {
    const loop = {
      'packages/core/src/roof/index.ts': "export * from '../index.ts';\nexport * from './roof.ts';",
    };
    expect(extra('packages/core/src/roof/roof.ts', loop)).toContain('packages/core/src/roof/roof.test.ts');
    const broken = orAll(() => {
      throw new Error('graf');
    });
    expect(report(broken)).toContain('celá sada');
  });

  it(`${T}: typ, poznámka, číslo formátu a jméno přidané do rozcestníku běh nemění`, () => {
    const len = 'packages/core/src/geometry/len.ts';
    const index = 'packages/core/src/roof/index.ts';
    const none = (file, before, more) => expect([...pick(file, more, { [file]: before }).tests].sort()).toEqual(ALWAYS); // prettier-ignore
    none(len, '// dřív\nexport type L = 1;\nexport const len = 1;');
    none(len, 'export const SCHEMA_VERSION = 211;', { [len]: 'export const SCHEMA_VERSION = 212;' });
    none(index, "export * from './roof.ts';", { [index]: "export * from './roof.ts';\nexport * from './novy.ts';", 'packages/core/src/roof/novy.ts': 'export const n = 1;' }); // prettier-ignore
    // Hodnota, nebo jméno odebrané a přesměrované v rozcestníku, běh mění.
    expect(pick(len, {}, { [len]: 'export const len = 2;' }).tests.length).toBeGreaterThan(ALWAYS.length);
    expect(pick(index, {}, { [index]: "export { roof } from './stara.ts';" }).tests.length).toBeGreaterThan(ALWAYS.length); // prettier-ignore
  });

  it(`${T}: nastavení před dokumentem – stačí jeden takový soubor mezi jinými`, () => {
    expect(pick(['docs/STAV.md', 'apps/web/src/c.ts', 'package-lock.json']).all).toBeTruthy();
  });

  it(`${T}: shrnutí česky řekne, kolik se vynechalo a proč`, () => {
    expect(report(pick('apps/web/src/c.ts'))).toMatch(/jen dotčené změnou, 4 z 9 souborů.*Vynechané \(5\)/);
    expect(report(pick('package.json'))).toMatch(/celá sada.*Důvod: mění se nastavení.*package\.json/);
  });
});
