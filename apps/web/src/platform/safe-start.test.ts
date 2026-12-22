import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOOT_KEY, beginStart, safeReason, startFinished } from './safe-start.ts';
import { isStoredSafeMode, setStoredSafeMode, type KeyValueStore } from './stored.ts';

function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

const T = 'pokyn uživatele 2026-11-29 / odolnost';

describe(`${T}: bezpečný start`, () => {
  afterEach(() => setStoredSafeMode(false));
  vi.spyOn(console, 'warn').mockImplementation(() => {});

  it(`${T}: běžný start, značka se po vykreslení smaže`, () => {
    const st = memory();
    expect(beginStart('', st)).toBeNull();
    expect(st.data.get(BOOT_KEY)).toBe('1');
    startFinished(st);
    expect(st.data.has(BOOT_KEY)).toBe(false);
    expect(beginStart('', st)).toBeNull();
  });

  it(`${T}: ?bezpecne zapne bezpečný režim`, () => {
    expect(beginStart('?bezpecne', memory())).toBe('adresa');
    expect(isStoredSafeMode()).toBe(true);
    expect(safeReason()).toBe('adresa');
  });

  it(`${T}: dva nedokončené starty po sobě → třetí start v bezpečném režimu`, () => {
    const st = memory();
    expect(beginStart('', st)).toBeNull();
    expect(beginStart('', st)).toBeNull();
    expect(beginStart('', st)).toBe('pady');
    startFinished(st);
    expect(beginStart('', st)).toBeNull();
  });

  it(`${T}: poškozená značka startu se bere jako nula`, () => {
    const st = memory();
    st.data.set(BOOT_KEY, 'nesmysl');
    expect(beginStart('', st)).toBeNull();
    expect(beginStart('', undefined)).toBeNull();
  });
});

describe('fronta 02-10: záložky na pozadí', () => {
  afterEach(() => setStoredSafeMode(false));
  vi.spyOn(console, 'warn').mockImplementation(() => {});

  it('fronta 02-10: tři záložky obnovené na pozadí (nevykreslí snímek) nezapnou bezpečný režim', () => {
    const st = memory();
    for (let i = 0; i < 3; i++) expect(beginStart('', st, true)).toBeNull();
    expect(beginStart('', st)).toBeNull();
  });

  it('fronta 02-10: start na pozadí nesmaže už napočítané pády', () => {
    const st = memory();
    beginStart('', st);
    beginStart('', st);
    expect(beginStart('', st, true)).toBe('pady');
    expect(st.data.get(BOOT_KEY)).toBe('2');
  });
});
