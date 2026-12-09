// Seznam souborů testovacích scén (průzkum postupu 4.3, krok 3: méně kolizí souběžných sessions).
// Každý soubor `packages/core/src/samples/scenes-*.ts` je jedna oblast scén; seznam modulů se generuje
// abecedně do `scenes-moduly.gen.ts`, takže nová scéna = nový soubor (nebo nová položka v souboru oblasti)
// a do sdíleného seznamu se nic ručně nepíše. Pořadí scén v nabídce určuje datum (scenes.ts).
//
//   npm run scenes      → přepíše scenes-moduly.gen.ts
//   test scenes-index   → selže, když soubor neodpovídá složce (návod v chybě)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../packages/core/src/samples/', import.meta.url));
export const GEN_FILE = 'scenes-moduly.gen.ts';

/** Soubory scén: `scenes-*.ts` kromě testů a samotného generovaného seznamu. */
export const sceneFiles = (dir = DIR) =>
  readdirSync(dir)
    .filter((f) => /^scenes-.+\.ts$/.test(f) && !f.endsWith('.test.ts') && f !== GEN_FILE)
    .sort();

/** Jméno modulu podle souboru (scenes-krov-k3.ts → scenes_krov_k3): vložení souboru nemění jiné řádky. */
const ident = (f) => f.replace(/\.ts$/, '').replace(/[^A-Za-z0-9]/g, '_');

/** Obsah generovaného souboru: jeden řádek na soubor scén (abecedně) – nový soubor = nový řádek. */
export function generate(files = sceneFiles()) {
  const lines = [
    '// GENEROVÁNO `npm run scenes` (tools/scenes-index.mjs) – ručně neupravovat.',
    '// Moduly testovacích scén; scenes.ts z nich posbírá ukázky a seřadí je podle data.',
    ...files.map((f) => `export * as ${ident(f)} from './${f}';`),
    '',
  ];
  return lines.join('\n');
}

export const current = (dir = DIR) => readFileSync(dir + GEN_FILE, 'utf8');

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(DIR + GEN_FILE, generate());
  console.log(`${GEN_FILE}: ${sceneFiles().length} souborů scén`);
}
