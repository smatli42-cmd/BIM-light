import type { ArchiveMeta } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { watchRecovery } from './recovery-offer.ts';

const T = 'STAV-ukladani 17 / nabídka obnovy';
const meta = (key: string) => ({ key }) as ArchiveMeta;

/** Kroky v čase: co je neuložené a co drží jiná karta; poslední krok trvá dál. */
async function shown(steps: { work: string[]; locked: string[] }[]) {
  let at = 0;
  const now = () => steps[Math.min(at, steps.length - 1)] ?? { work: [], locked: [] };
  const out: string[][] = [];
  await watchRecovery(
    {
      recoverable: async () => now().work.map(meta),
      elsewhere: async () => new Set(now().locked),
      wait: async () => void at++,
    },
    (list) => out.push(list.map((m) => m.key)),
  );
  return { out, waits: at };
}

describe(T, () => {
  it(`${T}: bez zámků se práce nabídne hned a dál se nečeká`, async () => {
    expect(await shown([{ work: ['a', 'b'], locked: [] }])).toEqual({ out: [['a', 'b']], waits: 0 });
  });

  it(`${T}: zámek staré stránky se uvolní až po několika vteřinách, práce se přesto nabídne`, async () => {
    const held = { work: ['a', 'b'], locked: ['a'] };
    const r = await shown([...Array<typeof held>(10).fill(held), { work: ['a', 'b'], locked: [] }]);
    expect(r.out).toEqual([['b'], ['a', 'b']]);
  });

  it(`${T}: práce dopsaná starou stránkou až po první kontrole se nabídne také`, async () => {
    const r = await shown([
      { work: [], locked: ['a'] },
      { work: ['a'], locked: [] },
    ]);
    expect(r.out).toEqual([[], ['a']]);
  });

  it(`${T}: projekt otevřený v jiné kartě se nenabídne a hlídání jednou skončí`, async () => {
    const r = await shown([{ work: ['a'], locked: ['a'] }]);
    expect(r.out).toEqual([[]]);
    expect(r.waits).toBe(30);
  });

  it(`${T}: práce začatá až po startu se jako „z minula“ nenabízí`, async () => {
    const r = await shown([
      { work: ['a'], locked: ['a'] },
      { work: ['nová', 'a'], locked: [] },
    ]);
    expect(r.out).toEqual([[], ['a']]);
  });
});
