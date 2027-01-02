// Pozná se pád od běžného konce? (zadání „Přidat záznam“ 2. 1. 2027, docs/STAV-odolnost.md, body 2, 6)
import type { LogStep, StepLog } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { stepLogStore } from '../../platform/step-log-store.ts';
import { clearUiStorage, type KeyValueStore } from '../../platform/stored.ts';
import { crashed, FORGET_MS, parseLog, sortRuns } from './crash.ts';

const P = 'STAV-odolnost / záznam kroků';
const MIN = 60_000;
const NOW = 100 * 24 * 60 * MIN;
const step = (at: number, more: Partial<LogStep> = {}): LogStep => ({
  name: 'a.b',
  from: 'AI',
  at,
  ms: 10,
  ...more,
});
const log = (run: string, more: Partial<StepLog> = {}): StepLog => ({
  ...{ v: 1, run, build: 'x', started: NOW - 60 * MIN, beat: NOW - MIN, events: [] },
  steps: [step(NOW - MIN - 5000)],
  ...more,
});
const sort = (logs: StepLog[], alive: string[] | null = [], discarded = false) =>
  sortRuns(logs, { alive: alive && new Set(alive), now: NOW, discarded });

describe(P, () => {
  it(`${P} 2: nedoběhlý krok i zmizení uprostřed práce je pád`, () => {
    expect(sort([log('a')]).crash?.run).toBe('a');
    const idle = { beat: NOW, steps: [step(NOW - 60 * MIN, { state: 'běží' })] };
    expect(crashed(log('a', idle))).toBe(true);
    expect(crashed(log('a', { ...idle, hidden: true }), true)).toBe(true);
  });

  it(`${P} 2: běžné zavření a obnovení pád není a záznam se uklidí`, () => {
    expect(sort([log('a', { closed: true })])).toEqual({ crash: null, drop: ['a'] });
  });

  it(`${P} 2: zavřená karta se uklidí, i když prohlížeč její zámek ještě neuvolnil`, () => {
    expect(sort([log('a', { closed: true })], ['a'])).toEqual({ crash: null, drop: ['a'] });
  });

  it(`${P} 2: druhá otevřená karta pád není a její záznam zůstane; bez zámků rozhodne poslední ozvání`, () => {
    expect(sort([log('a')], ['a'])).toEqual({ crash: null, drop: [] });
    expect(sort([log('a')], null)).toEqual({ crash: null, drop: [] });
    expect(sort([log('a', { beat: NOW - 2 * MIN, steps: [step(NOW - 2 * MIN)] })], null).crash?.run).toBe(
      'a',
    );
  });

  it(`${P} 2: uspaná skrytá karta, uvolněná karta a počítač vypnutý přes noc pád nejsou`, () => {
    const quiet = (ms: number) => ({ beat: NOW - MIN, steps: [step(NOW - MIN - ms)] });
    expect(crashed(log('a', { ...quiet(2 * MIN), hidden: true }))).toBe(false);
    expect(crashed(log('a', { ...quiet(1000), hidden: true }), true)).toBe(false);
    expect(crashed(log('a', { ...quiet(1000), hidden: true }))).toBe(true);
    expect(crashed(log('a', quiet(20 * MIN)))).toBe(false);
  });

  it(`${P} 2: z více pádů zůstane nejnovější, hodně starý se zahodí`, () => {
    const older = log('a', { beat: NOW - 30 * MIN, steps: [step(NOW - 30 * MIN)] });
    expect(sort([older, log('b')])).toMatchObject({ crash: { run: 'b' }, drop: ['a'] });
    const old = NOW - FORGET_MS - MIN;
    expect(sort([log('a', { beat: old, steps: [step(old)] })])).toEqual({ crash: null, drop: ['a'] });
  });

  it(`${P} 2: když se zápis nevejde, starý záznam zmizí a po řádném zavření falešně nehlásí pád`, () => {
    const data = new Map<string, string>([['bim-light.zaznam.a', JSON.stringify(log('a'))]]);
    const store = stepLogStore({
      ...{ length: 1, key: (i) => [...data.keys()][i] ?? null, getItem: (k) => data.get(k) ?? null },
      setItem: () => {
        throw new DOMException('plno', 'QuotaExceededError');
      },
      removeItem: (k) => void data.delete(k),
    });
    expect(store.write('a', 'x')).toBe(false);
    expect(data.size).toBe(0);
  });

  it(`${P} 6: poškozený záznam ani plné úložiště nic neshodí`, () => {
    for (const t of [
      null,
      '',
      '{',
      '[]',
      '{"v":2}',
      '{"v":1,"run":"a","build":"","beat":1,"started":1,"steps":[1],"events":[]}',
    ])
      expect(parseLog(t)).toBeNull();
    expect(parseLog(JSON.stringify(log('a')))).toEqual(log('a'));
    const full = {
      ...{ length: 1, key: () => 'bim-light.zaznam.a', getItem: () => '{' },
      setItem: () => {
        throw new DOMException('plno', 'QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('zakázáno');
      },
    } satisfies KeyValueStore;
    const store = stepLogStore(full);
    expect(store.write('a', 'x')).toBe(false);
    expect(store.all()).toEqual([{ run: 'a', text: '{' }]);
    expect(() => store.remove('a')).not.toThrow();
    expect(stepLogStore(undefined).all()).toEqual([]);
    expect(clearUiStorage(full)).toBe(0);
  });
});
