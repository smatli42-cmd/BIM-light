// Hlídač proměnných CSS (revize 66-1): každá proměnná použitá ve stylech sandboxu jako `var(--x)` bez
// náhradní hodnoty musí být někde definovaná (ve stylech, nebo ji nastavuje kód). Nedefinovaná proměnná
// nehlásí chybu – vlastnost se potichu nepoužije (průhledné záhlaví výkazu).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'apps/sandbox/src';
const files = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else out.push(p);
  }
  return out;
};
const all = files(ROOT);
const css = all.filter((f) => f.endsWith('.css'));
const code = all.filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f));

describe('revize 66-1: proměnné CSS', () => {
  it('revize 66-1: každá proměnná použitá bez náhradní hodnoty je definovaná', () => {
    const defined = new Set();
    for (const f of css)
      for (const m of readFileSync(f, 'utf8').matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
    // Proměnné nastavované kódem: style={{ '--x': … }} nebo style.setProperty('--x', …).
    for (const f of code)
      for (const m of readFileSync(f, 'utf8').matchAll(/['"`](--[\w-]+)['"`]/g)) defined.add(m[1]);
    const missing = [];
    for (const f of css)
      for (const m of readFileSync(f, 'utf8').matchAll(/var\(\s*(--[\w-]+)\s*\)/g))
        if (!defined.has(m[1])) missing.push(`${f.split(/[\\/]/).join('/')}: ${m[1]}`);
    expect(css.length).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });
});
