import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { csp } from './csp.ts';

// Na GitHub Pages běží stránka v podsložce /BIM-light/; lokálně stejně (dev i preview). Náhled větve `nahled`
// se v CI sestavuje s BIM_BASE=/BIM-light/nahled/, náhled větve nahled/<jméno> s /BIM-light/nahled/<jméno>/
// a pracovní verze (větev prace) s /BIM-light/prace/ (tools/ci-vetev.mjs, docs/postup-ci-prepinace.md).
const base = process.env['BIM_BASE'] ?? '/BIM-light/';

export default defineConfig({
  base,
  // Pracovní verze: vlastní jména v úložišti prohlížeče a označení v liště (src/platform/channel.ts).
  define: {
    'import.meta.env.BIM_CHANNEL': JSON.stringify(base === '/BIM-light/prace/' ? 'prace' : ''),
    'import.meta.env.BIM_BUILD': JSON.stringify((process.env['GITHUB_SHA'] ?? '').slice(0, 7)),
  },
  plugins: [preact(), csp()],
  // Vedlejší vlákno (kresba 3D pohledu) si knihovnu odečítání těles načítá až podle potřeby – to umí jen moduly.
  worker: { format: 'es' },
  // Knihovna průniků ve verzi z modulů: balená verze pro prohlížeč nese strom úseček uvnitř a pojistka proti
  // zacyklení (jádro covering/tree-guard.ts, RD-98) by na ni nedosáhla; testy navíc běží na stejném stromu.
  resolve: { alias: { 'polygon-clipping': 'polygon-clipping/dist/polygon-clipping.esm.js' } },
  server: { port: 5173, strictPort: true },
  preview: { port: 4317, strictPort: true },
});
