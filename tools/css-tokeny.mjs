// Hlídač tokenů vzhledu (návrh revize rozhraní 5.2, etapa R0; Rozhodl Code 7): vzhled ovládání jen
// z proměnných v apps/web/src/styles/theme.css. Mimo theme.css žádná pevná barva (#…, rgb(, hsl(),
// žádná velikost písma v px / rem / em / pt a zaoblení jen --r-sm / --r / --r-lg (nebo 0, 50 %).
// V komponentách ui/ totéž ve style={{…}}: žádná pevná barva ani fontSize.
// Dnešní porušení jsou sečtená v tools/css-tokeny.json (soubor → druh → počet); smí jen ubývat.
// Zápis nového stavu: node tools/css-tokeny.mjs > tools/css-tokeny.json
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = 'apps/web/src';
const THEME = 'apps/web/src/styles/theme.css';
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/;
const SIZE = /\d(?:px|rem|em|pt)\b/;
const RADIUS_OK = /^(?:var\(--r(?:-xs|-sm|-lg)?\)|0|50%|inherit|initial)$/;

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p.split(sep).join('/'));
  }
  return out;
};

/** Porušení v jedné deklaraci CSS (vlastnost: hodnota) – druh, nebo null. */
export function cssViolations(prop, value) {
  const out = [];
  if (COLOR.test(value)) out.push('barva');
  if ((prop === 'font-size' || prop === 'font') && SIZE.test(value)) out.push('pismo');
  if (
    /radius$/.test(prop) &&
    !value
      .trim()
      .split(/\s+/)
      .every((t) => RADIUS_OK.test(t))
  )
    out.push('zaobleni');
  return out;
}

/** Počty porušení v textu CSS. */
export function countCss(text) {
  const n = {};
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of bare.matchAll(/([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g))
    for (const k of cssViolations(m[1], m[2])) n[k] = (n[k] ?? 0) + 1;
  return n;
}

/** Počty porušení ve style={{…}} komponenty. */
export function countTsx(text) {
  const n = {};
  for (const m of text.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    const s = m[1];
    const colors = s.match(/['"`][^'"`]*?(?:#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\()/g)?.length ?? 0;
    // fontSize: číslo nebo řetězec s jednotkou je porušení, 'var(--fs…)' je v pořádku.
    const fonts = s.match(/\bfontSize\s*:\s*(?:\d|['"`][\d.]+(?:px|rem|em|pt))/g)?.length ?? 0;
    if (colors) n.barva = (n.barva ?? 0) + colors;
    if (fonts) n.pismo = (n.pismo ?? 0) + fonts;
  }
  return n;
}

/** Soubor → druh → počet pro celou aplikaci (bez theme.css). */
export function countTokens(root = process.cwd()) {
  const out = {};
  for (const abs of walk(join(root, ROOT))) {
    const f = relative(root, abs).split(sep).join('/');
    if (f === THEME) continue;
    let n = null;
    if (f.endsWith('.css')) n = countCss(readFileSync(abs, 'utf8'));
    else if (f.startsWith(`${ROOT}/ui/`) && f.endsWith('.tsx') && !f.includes('.test.'))
      n = countTsx(readFileSync(abs, 'utf8'));
    if (n && Object.keys(n).length) out[f] = Object.fromEntries(Object.entries(n).sort());
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(JSON.stringify(countTokens(), null, 2));
