// navrh-nastaveni-zobrazeni / NZ5: styl s dřívější značkou schodiště se otevře a pole zmizí (bez převodu).
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { parseProject, serializeProject } from '../persistence/index.ts';
import { DISPLAY_SCHEMA_VERSION } from './presets/create.ts';
import { exportDisplayPackage, parseDisplayPackage } from './package.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ5';
const model = createEmptyProject(sequentialIds(), 'Starší');

type Display = { styles: Record<string, Record<string, unknown>> };
type File = Display & { display: Display; model?: { display: Display } };

function withOldSymbol(text: string, path: (d: File) => Display, version: object) {
  const data = JSON.parse(text) as File;
  for (const s of Object.values(path(data).styles)) s['stairSymbol'] = { breakLine: 'double' };
  return JSON.stringify(Object.assign(data, version));
}

it(`${N}: balíček zobrazení verze 16 se značkou schodiště se načte, pole stairSymbol zmizí`, () => {
  const r = parseDisplayPackage(
    withOldSymbol(exportDisplayPackage(model.display), (d) => d, { schemaVersion: 16 }),
  );
  expect(r.ok).toBe(true);
  expect(JSON.stringify(r)).not.toContain('stairSymbol');
});

it(`${N}: projekt verze 157 se značkou schodiště ve stylu se otevře`, () => {
  const text = withOldSymbol(serializeProject(model), (d) => (d.model ?? d).display, { schemaVersion: 157 });
  const r = parseProject(text);
  if (!r.ok) throw new Error(r.error);
  expect(JSON.stringify(r.model.display)).not.toContain('stairSymbol');
  expect(r.model.display.schemaVersion).toBe(DISPLAY_SCHEMA_VERSION);
});
