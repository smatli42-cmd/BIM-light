// Karanténa náhodně padajících testů (docs/postup-ci-prepinace.md, průzkum 4.6): test v prohlížeči se značkou
// @karantena v názvu běží v CI zvlášť (úloha „Karanténa“, neblokuje), hlavní běh ho vynechá. Každý takový test
// má záznam v tools/karantena.json s vlastníkem a datem revize; po datu tento test spadne.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const T = 'postup-ci-prepinace / karanténa';
const TAG = '@karantena';
const DIR = 'apps/web/e2e';
const MAX = 5;

/** Problémy karantény: soubory se značkou vs. záznamy, vlastník, datum revize ke dni `today`. */
export function quarantineProblems(entries, taggedFiles, today) {
  const out = [];
  if (entries.length > MAX) out.push(`V karanténě je ${entries.length} testů, nejvýš ${MAX} – opravte je.`);
  const listed = new Set(entries.map((e) => e.soubor));
  for (const f of taggedFiles)
    if (!listed.has(f)) out.push(`${f} má značku ${TAG}, ale chybí v tools/karantena.json.`);
  for (const e of entries) {
    if (!taggedFiles.includes(e.soubor))
      out.push(`Záznam ${e.soubor} – v souboru už značka ${TAG} není, smažte ho.`);
    if (!e.vlastnik || !e.test || !e.duvod) out.push(`Záznam ${e.soubor} potřebuje test, vlastnik a duvod.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.revize ?? '')) out.push(`Záznam ${e.soubor}: revize není RRRR-MM-DD.`);
    else if (e.revize < today)
      out.push(`${e.soubor} „${e.test}“ je v karanténě po termínu ${e.revize} (${e.vlastnik}).`);
  }
  return out;
}

describe(`${T}: seznam a značky souhlasí`, () => {
  it(`${T} 1: každý test se značkou má záznam s vlastníkem a platným datem revize, nejvýš ${MAX}`, () => {
    const entries = JSON.parse(readFileSync('tools/karantena.json', 'utf8')).testy;
    const tagged = readdirSync(DIR)
      .filter((f) => f.endsWith('.spec.ts'))
      .filter((f) => readFileSync(`${DIR}/${f}`, 'utf8').includes(TAG))
      .map((f) => `${DIR}/${f}`);
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
    expect(quarantineProblems(entries, tagged, today)).toEqual([]);
  });

  it(`${T} 2: chybějící záznam, prošlý termín a zbylý záznam se najdou`, () => {
    const e = { soubor: 'a.spec.ts', test: 'x', vlastnik: 'C', duvod: 'CI #1', revize: '2026-12-10' };
    expect(quarantineProblems([e], ['a.spec.ts'], '2026-12-10')).toEqual([]);
    expect(quarantineProblems([e], ['a.spec.ts'], '2026-12-11')).toHaveLength(1);
    expect(quarantineProblems([], ['a.spec.ts'], '2026-12-10')).toHaveLength(1);
    expect(quarantineProblems([e], [], '2026-12-10')).toHaveLength(1);
  });

  it(`${T} 3: hlavní běh e2e karanténu vynechá, běh s E2E_KARANTENA=1 pustí jen ji`, () => {
    const config = readFileSync('apps/web/playwright.config.ts', 'utf8');
    expect(config).toContain('...(quarantine ? { grep: /@karantena/ } : { grepInvert: /@karantena/ })');
  });
});
