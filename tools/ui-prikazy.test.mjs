// Hlídač funkcí v rozhraní (docs/kontrola-menu.md): co šlo spustit z nabídky, nesmí při předělání grafiky
// tiše zmizet. Rozbor zdrojáků je v ui-volani.mjs, seznam v ui-prikazy.json.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../packages/core/src/index.ts';
import { currentList, listProblems, savedList } from './ui-prikazy.mjs';
import { calledCommands } from './ui-volani.mjs';

const T = 'kontrola-menu / hlídač rozhraní';
const dirs = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Malá aplikace z textů souborů; vrátí seřazená jména příkazů, které jde spustit. */
function called(files, known) {
  const root = mkdtempSync(join(tmpdir(), 'ui-volani-'));
  dirs.push(root);
  const all = { 'packages/core/src/index.ts': 'export {};', ...files };
  for (const [name, text] of Object.entries(all)) {
    const path = join(root, name.startsWith('packages/') ? name : `apps/web/src/${name}`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return [...calledCommands(root, new Set(known)).keys()].sort();
}

const MAIN = `import { App } from './ui/App.tsx';\nApp();`;

describe(T, () => {
  it(`${T} 1: seznam odpovídá zdrojákům – nic z rozhraní nezmizelo a nové příkazy jsou zapsané`, () => {
    const now = currentList(process.cwd(), createCoreRegistry().toolDescriptions());
    expect(now.length).toBeGreaterThan(500);
    expect(listProblems(savedList(process.cwd()), now)).toEqual([]);
  }, 120_000);

  it(`${T} 2: komponenta, kterou nikdo nevykreslí, se nepočítá, i když její soubor zůstal`, () => {
    const files = {
      'main.tsx': MAIN,
      'ui/App.tsx': `import { A } from './A.tsx';\nexport const App = () => A();`,
      'ui/A.tsx': `export const A = () => s.run('wall.create', {});\nexport const Old = () => s.run('wall.trim', {});`,
      'ui/B.tsx': `export const B = () => s.run('wall.join', {});`,
    };
    expect(called(files, ['wall.create', 'wall.trim', 'wall.join'])).toEqual(['wall.create']);
  });

  it(`${T} 3: skládané jméno platí jen pro slova napsaná v téže složce`, () => {
    const files = {
      'main.tsx': MAIN,
      'ui/App.tsx': `const KINDS = ['wallType', 'slabType'];\nexport const App = () => KINDS.map((k) => s.run(\`\${k}.delete\`, {}));`,
    };
    expect(called(files, ['wallType.delete', 'slabType.delete', 'room.delete'])).toEqual([
      'slabType.delete',
      'wallType.delete',
    ]);
  });

  it(`${T} 4: porovnání jména příkaz nespouští; vývoz přes index a odložené načtení se najdou`, () => {
    const files = {
      'main.tsx': MAIN,
      'ui/App.tsx': `import { P } from './p/index.ts';\nexport const App = () => {\n  if (last === 'wall.trim') P();\n  void import('./Late.tsx');\n};`,
      'ui/p/index.ts': `export * from './P.tsx';`,
      'ui/p/P.tsx': `export const P = () => s.run('wall.create', {});`,
      'ui/Late.tsx': `s.run('wall.join', {});`,
    };
    expect(called(files, ['wall.create', 'wall.trim', 'wall.join'])).toEqual(['wall.create', 'wall.join']);
  });

  it(`${T} 5: ztracený i nový příkaz se ohlásí s návodem, shoda mlčí`, () => {
    expect(listProblems(['a.b', 'c.d'], ['a.b', 'c.d'])).toEqual([]);
    const [lost] = listProblems(['a.b', 'c.d'], ['a.b']);
    expect(lost).toMatch(/c\.d.*--obnovit.*Rozhraní:/s);
    expect(listProblems(['a.b'], ['a.b', 'c.d'])[0]).toMatch(/nově volá: c\.d/);
  });
});
