import { defineConfig } from 'vitest/config';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PodleDelky } from './tools/rozdeleni-testu.mjs';
import { rozdelTesty } from './tools/testy-izolovane.mjs';

/** Testy, které potřebují vlastní čisté načtení modulů. */
const cwd = fileURLToPath(new URL('.', import.meta.url));
const own = rozdelTesty(cwd).vlastni;

/** Na náhledu jen testy ze seznamu (tools/dotcene-testy.mjs); prázdný seznam nebo žádný = všechny. */
const list = process.env['DOTCENE_TESTY'];
const only = new Set(list ? readFileSync(list, 'utf8').split('\n').filter(Boolean) : []);
const pick = (patterns: string[]) =>
  only.size
    ? globSync(patterns, { cwd })
        .map((f) => f.replaceAll('\\', '/'))
        .filter((f) => only.has(f))
    : patterns;

const common = {
  environment: 'node',
  // Testy nad ukázkovým domem (stavba celého modelu příkazy) trvají pod zátěží přes výchozích 5 s;
  // totéž beforeAll, který dům staví (výchozí 10 s, pod plnou zátěží přetékal).
  testTimeout: 20_000,
  hookTimeout: 20_000,
} as const;
// Po každém testu: kontrola celistvosti modelu u klientů „jako AI“ (revize 43-2); pojistka proti
// zacyklení knihovny průniků v Node (RD-98).
const setup = ['packages/core/src/testing/integrity-setup.ts', 'packages/mcp/src/clip-guard.ts'];

export default defineConfig({
  test: {
    sequence: { sequencer: PodleDelky },
    // V CI navíc délky nejdelších souborů, podklad pro rozdělení do částí.
    ...(process.env['CI'] && { reporters: ['default', 'github-actions', './tools/delky-testu-vypis.mjs'] }),
    projects: [
      {
        // Kód se přeloží jednou pro celý proces (bývala to většina času kontrol), moduly programu se ale pro každý
        // soubor spustí znovu, takže mezi soubory nezůstane žádný stav (fresh-modules-setup.ts).
        test: {
          ...common,
          name: 'sdilene',
          include: pick(['packages/{core,ifc}/src/**/*.test.ts', 'apps/*/src/**/*.test.{ts,tsx}']),
          exclude: own,
          isolate: false,
          setupFiles: ['packages/core/src/testing/fresh-modules-setup.ts', ...setup],
        },
      },
      {
        test: {
          ...common,
          name: 'samostatne',
          include: pick(['packages/mcp/src/**/*.test.ts', 'tools/**/*.test.mjs', ...own]),
          setupFiles: setup,
        },
      },
    ],
  },
});
