// Otevření uložených souborů všech vydání po dílech (vydani-prevody-<k>.test.mjs): s každým vydáním jich přibude přes
// dvacet a jeden soubor testu Vitest na víc procesů nerozdělí. Postup při chybě: vydani-prevody.test.mjs.
import { readdirSync, readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { RELEASES, SCHEMA_VERSION } from '../packages/core/src/index.ts';
import { samplePart } from '../packages/core/src/testing/sample-part.ts';
import { loadCore } from './format-jadro.mjs';
import { shapeOf } from './format-tvar.mjs';
import { checkFixture, unexplained, unpack } from './format-vzory.mjs';
import { releaseDir } from './vydani.mjs';

export const FIXTURE_PARTS = 4;

const filesOf = (r) => readdirSync(releaseDir(r.number)).filter((f) => f !== 'tvar.json.gz');

/** Soubory dílu: [{ r: vydání, file }]. */
export const fixturePart = (part) =>
  samplePart(
    RELEASES.flatMap((r) => filesOf(r).map((file) => ({ r, file }))),
    part,
    FIXTURE_PARTS,
  );

let now;
const shapes = new Map();
const load = (path) => unpack(readFileSync(path));

/** Soubor vydání se otevře beze ztráty. */
export async function openFixture({ r, file }) {
  const core = await loadCore();
  now ??= shapeOf();
  const dir = releaseDir(r.number);
  if (!shapes.has(dir)) shapes.set(dir, JSON.parse(load(`${dir}tvar.json.gz`)));
  const reasons = JSON.parse(readFileSync('tools/prevody-formatu.json', 'utf8'));
  const before = shapes.get(dir);
  const found = checkFixture(core, file.replace(/\.gz$/, ''), load(dir + file), { before, now });
  const open = unexplained(found.changes, reasons, r, SCHEMA_VERSION).map((c) => `${c.path} – ${c.what}`);
  expect([...found.errors, ...open]).toEqual([]);
}
