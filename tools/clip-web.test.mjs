// Web musí knihovnu průniků brát z modulů i s jejím stromem (docs/revize/2026-12-24-data-ai.md RD-98): balená
// verze nese vlastní kopii stromu, na kterou pojistka proti zacyklení (covering/tree-guard.ts) nedosáhne.
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { build } from 'vite';

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

it('revize 2026-12-24 RD-98: web sestaví knihovnu průniků s hlídaným stromem', async () => {
  const out = await build({
    configFile: path('apps/web/vite.config.ts'),
    root: path('apps/web'),
    publicDir: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      rollupOptions: { input: path('packages/core/src/covering/robust-clip.ts') },
    },
  });
  const modules = [out].flat().flatMap((o) => o.output.flatMap((c) => Object.keys(c.modules ?? {})));
  const used = modules
    .map((m) => m.replaceAll('\\', '/'))
    .filter((m) => /polygon-clipping|splaytree/.test(m));
  expect(used.map((m) => m.split('/').at(-1)).sort()).toEqual(['polygon-clipping.esm.js', 'splaytree.js']);
}, 60_000);
