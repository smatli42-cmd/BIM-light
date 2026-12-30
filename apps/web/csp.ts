// Zákaz cizího obsahu na sestavené stránce (bezpečnost 2026-12-30): kdyby se z otevřeného souboru přece jen dostal
// do stránky skript nebo odkaz, prohlížeč ho nespustí a data (projekt, klíč k AI) jinam nepošle. Spojení jde jen
// na služby, které program opravdu volá. Při vývoji (`npm run dev`) neplatí, Vite tam vkládá vlastní skripty.
import type { Plugin } from 'vite';

/** Kam program z prohlížeče volá. Úplnost hlídá tools/bezpecnost-webu.test.mjs proti seznamu služeb v jádře. */
export const CONNECT: readonly string[] = [
  'https://api.anthropic.com',
  'https://ags.cuzk.gov.cz',
  'https://services.cuzk.gov.cz',
  'https://dmvs.cuzk.gov.cz',
  'https://geoportal.npu.cz',
  'https://ags.vuv.cz',
  'https://gis.nature.cz',
  'https://mapy.geology.cz',
  // Most k AI jen na tomto počítači.
  'http://127.0.0.1:*',
  'ws://127.0.0.1:*',
];

export const CSP = [
  `default-src 'self'`,
  // Knihovna těles je WebAssembly.
  `script-src 'self' 'wasm-unsafe-eval'`,
  `worker-src 'self' blob:`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob:`,
  `font-src 'self' data:`,
  `connect-src 'self' data: blob: ${CONNECT.join(' ')}`,
  `object-src 'none'`,
  `frame-src 'none'`,
  `base-uri 'none'`,
  `form-action 'none'`,
].join('; ');

export const csp = (): Plugin => ({
  name: 'bim-light-csp',
  apply: 'build',
  // Hned za kódování, před první skript; `referrer`: služby ani cizí odkazy se nedozví, odkud se přišlo.
  transformIndexHtml: (html) =>
    html.replace(
      /<meta charset[^>]*>/,
      (charset) =>
        `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n` +
        '    <meta name="referrer" content="no-referrer" />',
    ),
});
