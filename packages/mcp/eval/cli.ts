// npm run eval -w @bim-light/mcp [-- složka]: projde sadu zadání bez AI, vypíše výsledek a do složky (výchozí
// dočasná) uloží projekty a obrázky, aby šly porovnat s během s AI.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAll } from './run.ts';

const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'bim-eval-'));
mkdirSync(out, { recursive: true });
const results = runAll(out);
for (const r of results) {
  console.log(`${r.ok ? 'OK  ' : 'CHYBA'} ${r.id} (${r.calls.length} volání)`);
  for (const p of r.problems) console.log(`      ${p}`);
  r.images.forEach((img, i) => writeFileSync(join(out, `${r.id}-${i + 1}.png`), img.png));
}
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad} / ${results.length} zadání v pořádku; soubory: ${out}`);
process.exitCode = bad ? 1 : 0;
