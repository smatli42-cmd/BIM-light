// Složka záloh na disku v síti, který neodpovídá (docs/STAV-ukladani.md 29): uložení projektu na ni nečeká věčně.
import { memoryProjectPlatform, storeBackup } from '@bim-light/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { browserDir, type DirHandle } from './backup-folder.ts';

const never = () => new Promise<never>(() => undefined);
const T = 'STAV-ukladani 29 / složka záloh neodpovídá';

/** Složka, která odpoví na `alive` prvních dotazů a pak mlčí. */
function silent(alive: number) {
  let asked = 0;
  const answer = <T>(v: T) => (++asked > alive ? never() : Promise.resolve(v));
  const h: DirHandle = {
    name: 'Zálohy',
    kind: 'directory',
    values: () => ({
      [Symbol.asyncIterator]: () => ({ next: () => answer({ done: true as const, value: undefined }) }),
    }),
    getFileHandle: () => answer({} as never),
    getDirectoryHandle: () => answer(h),
    removeEntry: () => answer(undefined),
  };
  return { h, asked: () => asked };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it(`${T}: práce se složkou po čase skončí srozumitelnou chybou a další pokusy už nečekají`, async () => {
  const disk = silent(0);
  const dir = browserDir(disk.h);
  const list = expect(dir.list()).rejects.toThrow('složka Zálohy neodpovídá');
  await vi.advanceTimersByTimeAsync(20_000);
  await list;
  // Úklid po nepovedené záloze jde do téže mrtvé složky: odpoví hned a disku se neptá.
  await expect(dir.remove('Dům.0001.bim')).rejects.toThrow('neodpovídá');
  expect(disk.asked()).toBe(1);
});

it(`${T}: ani disk, který se odpojí uprostřed zálohy, nezdrží uložení víc než jednou`, async () => {
  const root = browserDir(silent(2).h);
  const job = { key: 'k', base: 'Dům', text: '{}', savedAt: memoryProjectPlatform().now() };
  const done = expect(storeBackup(root, job)).rejects.toThrow('neodpovídá');
  await vi.advanceTimersByTimeAsync(20_000);
  await done;
});
