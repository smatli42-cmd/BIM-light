// Spočítá místa, která ráčna nastavení zobrazení hlídá (tools/display-ratchet.mjs): soubor → počet.
// Spuštění: `node tools/display-ratchet-count.mjs` vypíše dnešní stav jako JSON (pro tools/display-ratchet.json).
import { relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { RATCHET_FILES, RATCHET_IGNORES, RATCHET_RULES } from './display-ratchet.mjs';

/** Dnešní počty míst ve zdrojových souborech jádra (jen soubory s aspoň jedním místem). */
export async function countRatchet(root = process.cwd()) {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: RATCHET_FILES,
        ignores: RATCHET_IGNORES,
        languageOptions: { parser: tseslint.parser },
        rules: { 'no-restricted-syntax': ['error', ...RATCHET_RULES] },
      },
    ],
  });
  const results = await eslint.lintFiles(RATCHET_FILES);
  const out = {};
  for (const r of results) {
    const n = r.messages.filter((m) => m.ruleId === 'no-restricted-syntax').length;
    if (n) out[relative(root, r.filePath).split(sep).join('/')] = n;
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(JSON.stringify(await countRatchet(), null, 2));
