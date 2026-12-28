// Hlídač pravidla „co jde udělat myší, jde udělat i přes AI“ (základy 6, 15): aplikace mění model
// jen příkazy z registru jádra, tedy těmi, které AI vidí v seznamu nástrojů.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createCoreRegistry, LIVE_PAGE_TOOLS } from '../packages/core/src/index.ts';

const ROOT = 'apps/web/src';

function sources(dir = ROOT) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(path);
  }
  return out;
}

const used = new Set();
for (const file of sources()) {
  const src = readFileSync(file, 'utf8');
  // Přímé volání i příkaz předaný daty (`command: 'x.y'`) nebo volbou (`run(a ? 'x.y' : 'x.z'`).
  for (const m of src.matchAll(/\brun\(\s*['"]([a-zA-Z]+\.[a-zA-Z]+)['"]/g)) used.add(m[1]);
  for (const m of src.matchAll(/\bcommand:\s*['"]([a-zA-Z0-9]+\.[a-zA-Z0-9]+)['"]/g)) used.add(m[1]);
  for (const m of src.matchAll(
    /\brun\([^()'"]*\?\s*['"]([a-zA-Z]+\.[a-zA-Z]+)['"]\s*:\s*['"]([a-zA-Z]+\.[a-zA-Z]+)['"]/g,
  ))
    used.add(m[1]).add(m[2]);
}

describe('základy 6, 15: obrazovka používá jen příkazy, které vidí i AI', () => {
  const tools = new Set(
    createCoreRegistry()
      .toolDescriptions()
      .map((t) => t.name),
  );

  it('hlídač něco kontroluje', () => {
    expect(used.size).toBeGreaterThanOrEqual(15);
  });

  it.each([...used])('%s je v seznamu nástrojů pro AI', (name) => {
    expect(tools.has(name)).toBe(true);
  });

  it('aplikace nemění model jinou cestou (žádné editor.load / přímé přiřazení modelu)', () => {
    for (const file of sources()) {
      const src = readFileSync(file, 'utf8');
      expect(src, file).not.toMatch(/\.model\s*=[^=]/);
    }
  });
});

describe('základy 6, 15: příkaz předaný proměnnou je také z registru jádra (nález 71-2)', () => {
  // Jméno v proměnné se staticky nedohledá – stačí ale, že aplikace jiné příkazy než z jádra ani nemá:
  // registr si nestaví sama a nic do něj nepřidává, takže každé `run(x)` je nástroj pro AI (nebo chyba).
  it('nález 71-2: aplikace neregistruje vlastní příkazy a registr bere jen z jádra', () => {
    for (const file of sources()) {
      const src = readFileSync(file, 'utf8');
      expect(src, file).not.toMatch(/\bnew CommandRegistry\b|\bdefineCommand\b|registry\.register(Query)?\(/);
    }
  });
});

describe('navrh-most-nazivo / část 3: nástroje rozhraní mostu (app_*) obsluhuje stránka', () => {
  // app_view, app_selection, app_capture, app_state mění jen to, co program ukazuje; obsluha je v jedné
  // tabulce live-runner.ts (UI_TOOLS) – nástroj z jádra bez obsluhy by AI dostala, ale stránka by ho odmítla.
  const runner = readFileSync(join(ROOT, 'ai/live/live-runner.ts'), 'utf8');
  const app = [...LIVE_PAGE_TOOLS].filter((n) => n.startsWith('app.'));

  it('hlídač něco kontroluje', () => {
    expect(app.length).toBeGreaterThanOrEqual(4);
  });

  it.each(app)('%s má obsluhu ve stránce', (name) => {
    expect(runner).toContain(`'${name}':`);
  });
});
