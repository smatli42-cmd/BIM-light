// Rozdělení testů do částí CI podle délky (tools/rozdeleni-testu.mjs).
import { expect, it } from 'vitest';
import { delka, odKorene, rozdel } from './rozdeleni-testu.mjs';
import { rozdelTesty } from './testy-izolovane.mjs';

const P = 'postup-ci-prepinace 4 / rozdělení testů';

it(`${P}: každý soubor je právě v jedné části a pořadí na vstupu nic nemění`, () => {
  const { files } = rozdelTesty();
  for (const count of [1, 3, 4]) {
    const parts = rozdel(files, count);
    expect(parts.flatMap((p) => p.files).sort()).toEqual([...files].sort());
    expect(rozdel([...files].reverse(), count)).toEqual(parts);
  }
});

it(`${P}: části skončí skoro současně, i když je dlouhých souborů málo`, () => {
  const delky = { 'tools/a': 100, 'tools/b': 90, 'tools/c': 80, 'tools/d': 70 };
  const files = [...Object.keys(delky), ...Array.from({ length: 100 }, (_, i) => `tools/x${i}`)];
  const sums = rozdel(files, 4, delky).map((p) => p.sum);
  expect(Math.max(...sums) - Math.min(...sums)).toBeLessThan(3);
  expect(delka('tools/neznámý', delky)).toBeGreaterThan(0);
});

it(`${P}: cesta od kořene je stejná ve Windows i v Linuxu`, () => {
  expect(odKorene('D:\\x\\tools\\w\\packages\\core\\src\\a.test.ts', 'D:\\x\\tools\\w')).toBe(
    'packages/core/src/a.test.ts',
  );
  expect(odKorene('/home/r/tools/a.test.mjs', '/home/r')).toBe('tools/a.test.mjs');
});
