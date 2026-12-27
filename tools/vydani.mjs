// Příprava vydání pracovní verze (docs/postup-ci-prepinace.md 8): uloží tvar dat a vzorové soubory do
// tools/vzory/vydani-<číslo>/ a zapíše vydání do packages/core/src/persistence/releases.ts. Nic nepushuje.
// Použití: npm run vydani -- <číslo> [RRRR-MM-DD]
import { fork } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { shapeOf } from './format-tvar.mjs';
import { checkFixture, coverage, FIXED_FILES, fixturesOf, pack, pickSamples } from './format-vzory.mjs';

export const RELEASES_FILE = 'packages/core/src/persistence/releases.ts';
export const releaseDir = (number) => `tools/vzory/vydani-${number}/`;
const HERE = fileURLToPath(import.meta.url);

/** Text releases.ts s dalším vydáním na konci seznamu. */
export function withRelease(source, { number, date, schema, display }) {
  const m = /(export const RELEASES: readonly Release\[\] = \[)([\s\S]*?)(\];)/.exec(source);
  if (!m) throw new Error(`${RELEASES_FILE}: nenašel jsem seznam RELEASES`);
  const rows = m[2].trim() ? `${m[2].trimEnd()}\n` : '\n';
  const row = `  { number: ${number}, date: '${date}', schema: ${schema}, display: ${display} },\n`;
  return source.replace(m[0], () => `${m[1]}${rows}${row}${m[3]}`);
}

/** Proč vydání `number` s datem `date` nejde připravit; null = jde. */
export function releaseProblem(releases, number, date) {
  const next = (releases.at(-1)?.number ?? 0) + 1;
  if (number !== next) return `Další vydání má číslo ${next}, ne ${number}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
    return `Datum ${date} není RRRR-MM-DD`;
  return null;
}

/** Souběžný díl: postaví každou `of`-tou ukázku a uloží ji jako soubor projektu. */
async function buildPart(dir, part, of) {
  const core = await tsCore();
  core.SAMPLES.forEach((s, i) => {
    if (i % of !== part) return;
    writeFileSync(
      join(dir, `${s.key}.bim`),
      core.serializeProject(core.buildSample(s, core.sequentialIds())),
    );
  });
}

async function tsCore() {
  const { register } = await import('tsx/esm/api');
  register();
  return (await import('./format-jadro.mjs')).loadCore();
}

/** Všechny ukázky programu jako soubory ve složce `dir`. */
async function buildSamples(dir) {
  const of = Math.min(6, Math.max(1, availableParallelism() - 2));
  const runs = Array.from(
    { length: of },
    (_, part) =>
      new Promise((done, fail) => {
        const p = fork(HERE, ['--ukazky', dir, String(part), String(of)]);
        p.on('exit', (code) => (code ? fail(new Error(`Stavba ukázek selhala (díl ${part})`)) : done()));
      }),
  );
  await Promise.all(runs);
}

/** Vybere ukázky, sestaví vzorové soubory a ověří je; vrací { název: text }. */
function chooseFiles(core, shape, dir) {
  const texts = Object.fromEntries(
    readdirSync(dir)
      .sort()
      .map((f) => [f.slice(0, -'.bim'.length), readFileSync(join(dir, f), 'utf8')]),
  );
  const seen = Object.fromEntries(Object.entries(texts).map(([k, t]) => [k, coverage(shape, JSON.parse(t))]));
  const picked = pickSamples(seen);
  const all = new Set(Object.values(seen).flatMap((s) => [...s])).size;
  const got = picked.reduce((n, p) => n + p.gain, 0);
  console.log(`Ukázky (${picked.length}): ${picked.map((p) => p.key).join(', ')}`);
  console.log(`Pokrývají ${got} z ${all} polí, která používá aspoň jedna ukázka.`);
  const models = picked.map(({ key }) => {
    const r = core.parseProject(texts[key]);
    if (!r.ok) throw new Error(`Ukázka ${key}: ${r.error}`);
    return [key, r.model];
  });
  const files = fixturesOf(core, Object.fromEntries(models));
  const missing = FIXED_FILES.filter((f) => !files[f]);
  if (missing.length) throw new Error(`Ve vybraných ukázkách není z čeho uložit: ${missing.join(', ')}`);
  const shapes = { before: shape, now: shape };
  const bad = Object.entries(files).flatMap(([name, text]) => {
    const r = checkFixture(core, name, text, shapes, { draw: false });
    return [...r.errors, ...r.changes.map((c) => `${name}: ${c.path} – ${c.what}`)];
  });
  if (bad.length) throw new Error(`Vzory neprošly kontrolou:\n${bad.join('\n')}`);
  return files;
}

async function main(number, date) {
  const core = await tsCore();
  const problem = releaseProblem(core.RELEASES, number, date);
  const dir = releaseDir(number);
  if (problem || existsSync(dir)) throw new Error(problem ?? `Složka ${dir} už existuje`);
  const tmp = mkdtempSync(join(tmpdir(), 'bim-light-vydani-'));
  try {
    await buildSamples(tmp);
    const shape = shapeOf();
    const files = chooseFiles(core, shape, tmp);
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}tvar.json.gz`, pack(JSON.stringify(shape)));
    for (const [name, text] of Object.entries(files)) writeFileSync(`${dir}${name}.gz`, pack(text));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const release = { number, date, schema: core.SCHEMA_VERSION, display: core.DISPLAY_SCHEMA_VERSION };
  writeFileSync(RELEASES_FILE, withRelease(readFileSync(RELEASES_FILE, 'utf8'), release));
  console.log(
    `Vydání ${number} (${date}), formát ${release.schema}, vzory v ${dir}. Dál docs/postup-ci-prepinace.md 8.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [a, b, c, d] = process.argv.slice(2);
  const today = new Date().toLocaleDateString('sv-SE');
  const job = a === '--ukazky' ? buildPart(b, Number(c), Number(d)) : main(Number(a), b ?? today);
  await job.catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
}
