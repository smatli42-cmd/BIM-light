import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.{ts,tsx}', 'tools/**/*.test.mjs'],
    environment: 'node',
    // Po každém testu: kontrola celistvosti modelu u klientů „jako AI“ (revize 43-2); pojistka proti
    // zacyklení knihovny průniků v Node (RD-98).
    setupFiles: ['packages/core/src/testing/integrity-setup.ts', 'packages/mcp/src/clip-guard.ts'],
    // Testy nad ukázkovým domem (stavba celého modelu příkazy) trvají pod zátěží přes výchozích 5 s;
    // totéž beforeAll, který dům staví (výchozí 10 s, pod plnou zátěží přetékal).
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
