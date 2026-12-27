import { describe, expect, it } from 'vitest';
import { channelStore, storageName } from './channel.ts';
import { clearUiStorage, readStored, uiKeys, writeStored, type StoredSpec } from './stored.ts';

const T = 'postup-ci-prepinace 8 / oddělené úložiště';

/** Úložiště jedné domény, které sdílí vývojová i pracovní verze. */
function domain() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

const SPEC: StoredSpec<string> = {
  key: 'bim-light.ui',
  version: 1,
  fallback: () => 'výchozí',
  parse: (d) => (typeof d === 'string' ? d : undefined),
};

describe(T, () => {
  it(`${T}: vývojová verze a náhledy mají dnešní jména, pracovní vlastní`, () => {
    expect(storageName('bim-light-projekty', '')).toBe('bim-light-projekty');
    expect(storageName('bim-light-projekty', 'prace')).toBe('bim-light-prace-projekty');
    expect(storageName('bim-light.ui', 'prace')).toBe('bim-light-prace.ui');
    expect(storageName('bim-light-secret.ai-key', 'prace')).toBe('bim-light-prace-secret.ai-key');
    expect(() => storageName('ui', '')).toThrow();
  });

  it(`${T}: nastavení se navzájem nevidí a Obnovit rozhraní maže jen vlastní`, () => {
    const d = domain();
    const [root, work] = [channelStore(d, ''), channelStore(d, 'prace')];
    writeStored(SPEC, 'kořen', root);
    expect(readStored(SPEC, work)).toBe('výchozí');
    writeStored(SPEC, 'práce', work);
    work.setItem('bim-light.project.x', '1');
    expect([readStored(SPEC, root), readStored(SPEC, work)]).toEqual(['kořen', 'práce']);
    expect(uiKeys(root)).toEqual(['bim-light.ui']);
    expect(uiKeys(work)).toEqual(['bim-light.ui']);
    expect(clearUiStorage(root)).toBe(1);
    expect(readStored(SPEC, work)).toBe('práce');
    writeStored(SPEC, 'kořen', root);
    expect(clearUiStorage(work)).toBe(1);
    expect([...d.data.keys()].sort()).toEqual(['bim-light-prace.project.x', 'bim-light.ui']);
  });
});
