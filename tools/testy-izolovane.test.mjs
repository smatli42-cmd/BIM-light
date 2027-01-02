// Dělení testů na sdílené a samostatné načtení (tools/testy-izolovane.mjs).
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DUVODY, potrebujeVlastni, rozdelTesty } from './testy-izolovane.mjs';

const P = 'postup-ci-prepinace 4 / načítání testů';

it(`${P}: podvržený modul, čas nebo okno prohlížeče dostane vlastní načtení, obyčejný test ne`, () => {
  for (const text of [
    "vi.mock('./a.ts')",
    "vi.stubGlobal('window', {})",
    'vi.useFakeTimers()',
    'installDom();',
    'const t = performance.now();',
  ])
    expect(potrebujeVlastni('a.test.ts', text), text).toBe(true);
  expect(potrebujeVlastni('a.test.ts', 'const f = vi.fn(); expect(f).toBeDefined();')).toBe(false);
});

it(`${P}: dělí všechny testy a výjimky s důvodem ukazují na soubory, které existují`, () => {
  const { files, vlastni } = rozdelTesty();
  expect(files.length).toBeGreaterThan(2000);
  expect(vlastni.length).toBeLessThan(files.length / 4);
  for (const f of Object.keys(DUVODY)) expect(existsSync(f) && vlastni.includes(f), f).toBe(true);
});
