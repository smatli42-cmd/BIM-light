// Převody od vydání 1 (docs/postup-ci-prepinace.md 8): soubory každého vydání pracovní verze otevře i dnešní
// program – beze ztráty dat, celistvé, ve tvaru dnešního formátu a vykreslí je. Dokud není žádné vydání
// (vývojová fáze), nic se nevynucuje. Otevření jednotlivých souborů: díly vydani-prevody-<k>.test.mjs.
//
// Když test spadne po změně formátu:
//  1. napiš krok převodu (packages/core/src/persistence/migrations*.ts), který data převede nebo doplní;
//  2. každou změnu, kterou test vypíše, zapiš do tools/prevody-formatu.json:
//       { "verze": <nová SCHEMA_VERSION>, "cesta": "cabinets.*.sliding.mount", "duvod": "převedeno: na sliding.system" }
//     důvod začíná „převedeno:“, „doplněno:“, nebo „zahozeno:“ (jen když data opravdu nejdou převést).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DISPLAY_SCHEMA_VERSION, RELEASES, SCHEMA_VERSION } from '../packages/core/src/index.ts';
import { loadCore } from './format-jadro.mjs';
import { lostByMigration } from './format-plny.mjs';
import { shapeChanges, shapeOf } from './format-tvar.mjs';
import { badReasons, unexplained, unpack } from './format-vzory.mjs';
import { FIXTURE_PARTS, fixturePart } from './vydani-prevody.mjs';
import { releaseDir } from './vydani.mjs';

const T = 'postup-ci-prepinace 8 / převody od vydání 1';
const REASONS = JSON.parse(readFileSync('tools/prevody-formatu.json', 'utf8'));
const load = (path) => unpack(readFileSync(path));
/** Cesty, které se v tvaru jakkoli liší (i nová nepovinná pole). */
const changedPaths = (a, b) =>
  Object.keys({ ...a, ...b }).filter((p) => JSON.stringify(a[p]) !== JSON.stringify(b[p]));
const lines = (changes) => changes.map((c) => `${c.path} – ${c.what}`);

const core = RELEASES.length ? await loadCore() : null;
const now = RELEASES.length ? shapeOf() : null;

describe(T, () => {
  it(`${T}: vydání jdou po sobě, mají vzory a formát se nevrací`, () => {
    expect(RELEASES.map((r) => r.number)).toEqual(RELEASES.map((_, i) => i + 1));
    const dirs = readdirSync('tools/vzory').filter((d) => d.startsWith('vydani-'));
    expect(dirs.length).toBe(RELEASES.length);
    for (const r of RELEASES) expect(existsSync(`${releaseDir(r.number)}tvar.json.gz`), r.number).toBe(true);
    const schemas = [...RELEASES.map((r) => r.schema), SCHEMA_VERSION];
    expect(schemas).toEqual([...schemas].sort((a, b) => a - b));
    expect(Math.max(0, ...RELEASES.map((r) => r.display))).toBeLessThanOrEqual(DISPLAY_SCHEMA_VERSION);
  });

  it(`${T}: záznamy v prevody-formatu.json mají verzi, cestu a důvod`, () => {
    expect(badReasons(REASONS)).toEqual([]);
  });

  it(`${T}: díly testu dohromady otevřou každý soubor každého vydání`, () => {
    const parts = Array.from({ length: FIXTURE_PARTS }, (_, i) => i + 1);
    for (const part of parts) expect(existsSync(`tools/vydani-prevody-${part}.test.mjs`), part).toBe(true);
    expect(existsSync(`tools/vydani-prevody-${FIXTURE_PARTS + 1}.test.mjs`)).toBe(false);
    const opened = parts.flatMap((k) => fixturePart(k).map((x) => `${x.r.number}/${x.file}`)).sort();
    const stored = RELEASES.flatMap((r) =>
      readdirSync(releaseDir(r.number)).map((f) => `${r.number}/${f}`),
    ).filter((f) => !f.endsWith('/tvar.json.gz'));
    expect(opened).toEqual(stored.sort());
  });

  for (const r of RELEASES) {
    const dir = releaseDir(r.number);
    const before = JSON.parse(load(`${dir}tvar.json.gz`));
    const open = (changes) => lines(unexplained(changes, REASONS, r, SCHEMA_VERSION));

    it(`${T}: vydání ${r.number} – žádné pole formátu nezmizelo bez převodu a důvodu`, () => {
      if (r.schema === SCHEMA_VERSION)
        expect(changedPaths(before, now), 'Formát dat se změnil, zvyš SCHEMA_VERSION o 1').toEqual([]);
      expect(open(shapeChanges(before, now))).toEqual([]);
    });

    it(`${T}: vydání ${r.number} – převod nic neztratí ani v polích, která žádný vzor nemá`, () => {
      const lost = lostByMigration(before, core.PROJECT_MIGRATIONS, r.schema, SCHEMA_VERSION);
      expect(open(lost)).toEqual([]);
    }, 60_000);
  }
});
