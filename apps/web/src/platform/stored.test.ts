import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOOK_STORED } from '../ui/theme.ts';
import { PANELS_STORED, SPLIT_STORED } from '../ui/panel-sizes.ts';
import {
  clearUiStorage,
  readStored,
  setStoredSafeMode,
  writeStored,
  type KeyValueStore,
  type StoredSpec,
} from './stored.ts';

/** Úložiště v paměti (v Node localStorage není). */
function memory(init: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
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

const COUNT: StoredSpec<{ n: number }> = {
  key: 'bim-light.test',
  version: 2,
  fallback: () => ({ n: 0 }),
  parse: (d) =>
    d && typeof d === 'object' && typeof (d as { n: unknown }).n === 'number'
      ? (d as { n: number })
      : undefined,
  migrate: { 0: (d) => ({ count: Number(d) }), 1: (d) => ({ n: (d as { count: number }).count }) },
};

const T = 'pokyn uživatele 2026-11-29 / odolnost';

describe(`${T}: bezpečné čtení uloženého nastavení`, () => {
  afterEach(() => setStoredSafeMode(false));
  vi.spyOn(console, 'warn').mockImplementation(() => {});

  it(`${T}: chybějící klíč → výchozí hodnota`, () => {
    expect(readStored(COUNT, memory())).toEqual({ n: 0 });
  });

  it(`${T}: bez úložiště (soukromé okno) → výchozí, zápis nespadne`, () => {
    expect(readStored(COUNT, undefined)).toEqual({ n: 0 });
    expect(() => writeStored(COUNT, { n: 1 }, undefined)).not.toThrow();
  });

  it('kopie mezi projekty (kontrola kroku): plné úložiště – zápis vrátí false (schránka mezi kartami to ohlásí)', () => {
    const full = {
      ...memory(),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(writeStored(COUNT, { n: 1 }, full)).toBe(false);
    expect(writeStored(COUNT, { n: 1 }, memory())).toBe(true);
  });

  it(`${T}: zápis a čtení v obálce s verzí`, () => {
    const st = memory();
    writeStored(COUNT, { n: 7 }, st);
    expect(JSON.parse(st.data.get('bim-light.test')!)).toEqual({ v: 2, data: { n: 7 } });
    expect(readStored(COUNT, st)).toEqual({ n: 7 });
  });

  it.each([
    ['nesmysl (ne JSON)', '{{{nesmysl'],
    ['špatný tvar', JSON.stringify({ v: 2, data: { n: 'x' } })],
    ['prázdná data', JSON.stringify({ v: 2, data: null })],
    ['novější verze', JSON.stringify({ v: 9, data: { n: 1 } })],
  ])(`${T}: %s → zahodit, zalogovat, výchozí`, (_, text) => {
    const st = memory({ 'bim-light.test': text });
    expect(readStored(COUNT, st)).toEqual({ n: 0 });
    expect(st.data.has('bim-light.test')).toBe(false);
    expect(console.warn).toHaveBeenCalled();
  });

  it(`${T}: stará verze se převede migracemi (0 → 1 → 2 i 1 → 2)`, () => {
    expect(readStored(COUNT, memory({ 'bim-light.test': '5' }))).toEqual({ n: 5 });
    const v1 = JSON.stringify({ v: 1, data: { count: 3 } });
    expect(readStored(COUNT, memory({ 'bim-light.test': v1 }))).toEqual({ n: 3 });
  });

  it(`${T}: stará verze bez migrace → výchozí`, () => {
    const spec = { ...COUNT, migrate: {} };
    expect(readStored(spec, memory({ 'bim-light.test': JSON.stringify({ v: 1, data: {} }) }))).toEqual({
      n: 0,
    });
  });

  it(`${T}: čtení, které vyhodí výjimku (zakázané úložiště), start neshodí`, () => {
    const st = {
      ...memory(),
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(readStored(COUNT, st)).toEqual({ n: 0 });
  });

  it(`${T}: bezpečný režim nečte ani nepřepisuje uložené nastavení`, () => {
    const st = memory({ 'bim-light.test': JSON.stringify({ v: 2, data: { n: 4 } }) });
    setStoredSafeMode(true);
    expect(readStored(COUNT, st)).toEqual({ n: 0 });
    writeStored(COUNT, { n: 9 }, st);
    setStoredSafeMode(false);
    expect(readStored(COUNT, st)).toEqual({ n: 4 });
  });

  it(`${T}: Obnovit rozhraní smaže jen nastavení rozhraní, nikdy projekty ani cizí klíče`, () => {
    const st = memory({
      'bim-light.ui': '{}',
      'bim-light.panels': '{}',
      'bim-light.project.abc': 'projekt',
      'jiny-web': 'x',
    });
    expect(clearUiStorage(st)).toBe(2);
    expect([...st.data.keys()].sort()).toEqual(['bim-light.project.abc', 'jiny-web']);
  });
});

describe(`${T}: skutečné uložené hodnoty rozhraní`, () => {
  it(`${T}: vzhled – starý zápis bez obálky se převezme, neznámé pole → výchozí`, () => {
    const st = memory({ 'bim-light.ui': JSON.stringify({ theme: 'dark', paper: 'zelený', size: 'obří' }) });
    expect(readStored(LOOK_STORED, st)).toEqual({ theme: 'dark', paper: 'light', size: 'medium' });
  });

  it(`${T}: panely – nesmyslná šířka se omezí, pole místo objektu → výchozí`, () => {
    const st = memory({ 'bim-light.panels': JSON.stringify({ v: 1, data: { infobox: 1e9, content: 'x' } }) });
    expect(readStored(PANELS_STORED, st)).toEqual({ infobox: 600, content: 300, side: 242, cabinet: 234 });
    expect(readStored(PANELS_STORED, memory({ 'bim-light.panels': '[1,2]' }))).toEqual({
      infobox: 233,
      content: 300,
      side: 242,
      cabinet: 234,
    });
  });

  it(`${T}: podíl oken – staré holé číslo i nesmysl`, () => {
    expect(readStored(SPLIT_STORED, memory({ 'bim-light.windows-split': '0.3' }))).toBe(0.3);
    expect(readStored(SPLIT_STORED, memory({ 'bim-light.windows-split': '"abc"' }))).toBe(0.5);
  });
});
