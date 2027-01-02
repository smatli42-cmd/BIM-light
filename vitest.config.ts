import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import { rozdelTesty } from './tools/testy-izolovane.mjs';

/** Testy, které potřebují vlastní čisté načtení modulů. */
const own = rozdelTesty(fileURLToPath(new URL('.', import.meta.url))).vlastni;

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
    projects: [
      {
        // Jádro se načte jednou pro celý proces, ne znovu pro každý soubor (bývala to většina času kontrol).
        test: {
          ...common,
          name: 'sdilene',
          include: ['packages/{core,ifc}/src/**/*.test.ts', 'apps/*/src/**/*.test.{ts,tsx}'],
          exclude: own,
          isolate: false,
          setupFiles: [
            ...setup,
            'packages/core/src/testing/shared-setup.ts',
            'apps/web/src/testing/fresh-app-setup.ts',
          ],
        },
      },
      {
        test: {
          ...common,
          name: 'samostatne',
          include: ['packages/mcp/src/**/*.test.ts', 'tools/**/*.test.mjs', ...own],
          setupFiles: setup,
        },
      },
    ],
  },
});
