// Klíč k API a nastavení okna AI (K6): jen lokálně, jde smazat, nikam jinam se nedostane.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clearUiStorage, readStored, uiKeys, writeStored, type KeyValueStore } from '../platform/stored.ts';
import { AI_MODELS, DEFAULT_MODEL, emptyUsage, modelById, usageCost, usageText } from './ai-models.ts';
import {
  AI_KEY_STORED,
  AI_SETTINGS_STORED,
  DEFAULT_AI_SETTINGS,
  forgetKey,
  maskKey,
  readKey,
  saveKey,
} from './ai-settings.ts';

const P = 'navrh-schodiste-ai část B2 / K6';

function mapStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe(`${P}: vlastní klíč uživatele`, () => {
  it(`${P}: klíč není nastavení rozhraní – Obnovit rozhraní ho nesmaže a není v seznamu nastavení`, () => {
    const store = mapStore();
    writeStored(AI_KEY_STORED, 'nahrada-klice', store);
    writeStored(AI_SETTINGS_STORED, DEFAULT_AI_SETTINGS, store);
    expect(uiKeys(store)).toEqual(['bim-light.ai']);
    clearUiStorage(store);
    expect(readStored(AI_KEY_STORED, store)).toBe('nahrada-klice');
  });

  it(`${P}: „nepamatovat“ drží klíč jen v paměti stránky; Smazat klíč ho zapomene`, () => {
    saveKey('  nahrada-klice  ', false);
    expect(readKey()).toBe('nahrada-klice');
    forgetKey();
    expect(readKey()).toBe('');
  });

  it(`${P}: klíč se ukazuje jen zkráceně`, () => {
    expect(maskKey('sk-ant-api03-abcdefghijklmnop-1234')).toBe('sk-ant-…1234');
    expect(maskKey('kratky')).toBe('••••');
  });

  it(`${P}: s klíčem pracují jen soubory okna AI – do projektu, adresy ani logu se nedostane`, () => {
    const allowed = [
      'ai-settings.ts',
      'ai-state.ts',
      'ai-actions.ts',
      'ai-client.ts',
      'AiSetup.tsx',
      'AiPanel.tsx',
    ];
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? files(join(dir, e.name))
          : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)
            ? [join(dir, e.name)]
            : [],
      );
    for (const f of files('apps/web/src')) {
      const src = readFileSync(f, 'utf8');
      const touches = /AI_KEY_STORED|readKey\(|saveKey\(|\.key\b.*apiKey|apiKey/.test(src);
      if (touches)
        expect(
          allowed.some((a) => f.endsWith(a)),
          f,
        ).toBe(true);
      if (allowed.some((a) => f.endsWith(a))) expect(src, f).not.toMatch(/console\.\w+\([^)]*key/i);
    }
  });
});

describe(`${P}: volba modelu a spotřeba`, () => {
  it(`${P}: výchozí nejnovější Opus, vedle levnější možnost; neznámý model = výchozí`, () => {
    expect(DEFAULT_MODEL).toBe('claude-opus-5-5');
    expect(AI_MODELS.map((m) => m.id)).toContain('claude-sonnet-5-5');
    expect(AI_SETTINGS_STORED.parse({ model: 'gpt-x', maxRounds: 999 })).toEqual(DEFAULT_AI_SETTINGS);
    expect(modelById('claude-sonnet-5-5').price.input).toBeLessThan(modelById(DEFAULT_MODEL).price.input);
  });

  it(`${P}: odhad ceny a text spotřeby za dotaz`, () => {
    const u = { ...emptyUsage(), input: 1_000_000 };
    expect(usageCost(u, modelById(DEFAULT_MODEL))).toBeCloseTo(4);
    const t = usageText(
      { input: 2000, output: 500, cacheRead: 9000, cacheWrite: 0 },
      modelById(DEFAULT_MODEL),
    );
    expect(t).toMatch(/tokenů vstupu \(z toho 9.000 z mezipaměti\), 500 výstupu ≈ 0,02 USD/);
  });
});
