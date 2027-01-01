// Rychlá smyčka agenta (docs/postup-ci-prepinace.md, průzkum docs/vyzkum-postup-ai.md 4.6): Stop hook Claude Code
// (.claude/settings.json) před koncem tahu spustí typy (tsc) dotčených balíků a testy, které změněné soubory
// používají (vitest related); u změny webu i seznam příkazů v rozhraní (ui-prikazy.mjs). Při chybě skončí kódem 2 – agent nesmí skončit a dostane výpis chyby. Celé CI
// (e2e, všechny testy) zůstává pojistkou: vitest related nevidí testy, ke kterým vede cesta jen přes registr.
// Ručně: node tools/rychla-kontrola.mjs  (vypnout: RYCHLA_KONTROLA=0)
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE = /\.(ts|tsx|mjs|js)$/;
/** Nejvýš tolikrát po sobě hook zastaví konec tahu; pak pustí (aby agent neuvízl ve smyčce). */
const MAX_BLOCKS = 3;
/** Nejpomalejší typování první (mcp, web): ve dvou řadách tak žádné nečeká na konec. */
const PROJECTS = ['packages/mcp', 'apps/web', 'packages/core', 'packages/ifc'];
/** Tolik typových kontrol smí běžet naráz vedle testů. */
const TYPE_LANES = 2;

/** Procesy vitestu: polovina jader. Výchozí „všechna jádra bez jednoho“ při víc sessions naráz přetěžovalo
 *  počítač a testy padaly na limitu 20 s (24. 12. 2026). */
export const testWorkers = (cores) => Math.max(1, Math.floor(cores / 2));

/** Spustí úlohy v daném pořadí, nejvýš `lanes` naráz; výsledky v pořadí úloh. */
export async function limited(jobs, lanes) {
  const out = [];
  let next = 0;
  const lane = async () => {
    while (next < jobs.length) {
      const i = next++;
      out[i] = await jobs[i]();
    }
  };
  await Promise.all(Array.from({ length: lanes }, lane));
  return out;
}

/** Které balíky typovat: změna jádra může rozbít všechny, jinak jen balík se změnou. */
export function projectsFor(files) {
  if (files.some((f) => f.startsWith('packages/core/'))) return PROJECTS;
  return PROJECTS.filter((p) => files.some((f) => f.startsWith(`${p}/`)));
}

/** Co předat `vitest related`: zdrojové soubory (ne e2e – ty běží v CI). Soubor jádra se nahradí testy ze své
 *  složky: přes `index.ts` jádra vede import skoro ke všem testům a related by pustil celou sadu (~2 min). */
export function testTargets(files, testsIn = (_dir) => []) {
  const out = new Set();
  for (const f of files.filter((f) => SOURCE.test(f) && !f.startsWith('apps/web/e2e/'))) {
    if (!f.startsWith('packages/core/src/') || /\.test\.tsx?$/.test(f)) out.add(f);
    else for (const t of testsIn(dirname(f))) out.add(t);
  }
  return [...out];
}

/** Změna webu může přidat nebo ztratit příkaz v rozhraní: srovnat se seznamem tools/ui-prikazy.json. */
export const touchesUi = (files) =>
  files.some((f) => /^apps\/web\/src\/.*\.tsx?$/.test(f) && !/\.test\./.test(f));

const testsInDir = (root) => (dir) =>
  readdirSync(join(root, dir))
    .filter((n) => /\.test\.tsx?$/.test(n))
    .map((n) => `${dir}/${n}`);

const git = (root, ...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();

function baseCommit(root) {
  try {
    return git(root, 'merge-base', 'HEAD', 'origin/main');
  } catch {
    return 'HEAD';
  }
}

/** Změněné soubory oproti `main` (i necommitnuté a nové) a otisk jejich obsahu. */
function changes(root) {
  const base = baseCommit(root);
  const tracked = git(root, 'diff', '--name-only', base).split('\n');
  const untracked = git(root, 'ls-files', '--others', '--exclude-standard').split('\n');
  // I smazané soubory: smazání může rozbít importy jinde (typy je chytí); testy se hledají jen k existujícím.
  const files = [...new Set([...tracked, ...untracked])].filter(Boolean);
  const hash = createHash('sha1').update(git(root, 'diff', base));
  for (const f of untracked.filter((u) => u && existsSync(join(root, u))))
    hash.update(readFileSync(join(root, f)));
  return { files, print: hash.digest('hex') };
}

export function run(root, args) {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, FORCE_COLOR: '0' } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => done({ ok: code === 0, out }));
  });
}

/** Typy (tsc) dotčených balíků, nejvýš dva naráz; mezivýsledky v node_modules/.cache. */
export function checkTypes(root, files) {
  const cache = join(root, 'node_modules/.cache/rychla-kontrola');
  mkdirSync(cache, { recursive: true });
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  const types = projectsFor(files).map((p) => () => {
    const info = join(cache, `${p.replace('/', '-')}.tsbuildinfo`);
    return run(root, [tsc, '-p', p, '--noEmit', '--incremental', '--tsBuildInfoFile', info]).then((r) => ({
      name: `typy ${p}`,
      ...r,
    }));
  });
  return limited(types, TYPE_LANES);
}

async function check(root, files) {
  const jobs = [checkTypes(root, files)];
  const existing = files.filter((f) => existsSync(join(root, f)));
  const testable = testTargets(existing, testsInDir(root));
  if (testable.length) {
    const vitest = join(root, 'node_modules/vitest/vitest.mjs');
    const workers = `--maxWorkers=${testWorkers(availableParallelism())}`;
    const args = [vitest, 'related', '--run', '--passWithNoTests', '--reporter=dot', workers, ...testable];
    jobs.push(run(root, args).then((r) => ({ name: 'testy (vitest related)', ...r })));
  }
  if (touchesUi(files) && existsSync(join(root, 'tools/ui-prikazy.mjs')))
    jobs.push(run(root, ['tools/ui-prikazy.mjs']).then((r) => ({ name: 'příkazy v rozhraní', ...r })));
  return (await Promise.all(jobs)).flat();
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

/** Počítadlo zastavení po sobě pro jednu session (smaže se, když kontrola projde). */
function blocks(cache, session, next) {
  const file = join(cache, `zastaveni-${String(session).replace(/[^\w-]/g, '')}.txt`);
  const now = existsSync(file) ? Number(readFileSync(file, 'utf8')) || 0 : 0;
  if (next !== undefined) writeFileSync(file, String(next));
  return now;
}

async function main() {
  if (process.env.RYCHLA_KONTROLA === '0') return 0;
  const input = readInput();
  const root = git(input.cwd || process.cwd(), 'rev-parse', '--show-toplevel');
  if (!existsSync(join(root, 'node_modules/vitest'))) {
    console.error('rychlá kontrola: chybí node_modules (npm ci) – přeskočeno.');
    return 0;
  }
  const { files, print } = changes(root);
  const cache = join(root, 'node_modules/.cache/rychla-kontrola');
  mkdirSync(cache, { recursive: true });
  const okFile = join(cache, 'posledni-ok.txt');
  if (files.length === 0 || (existsSync(okFile) && readFileSync(okFile, 'utf8') === print)) return 0;
  const started = Date.now();
  const failed = (await check(root, files)).filter((r) => !r.ok);
  const secs = Math.round((Date.now() - started) / 1000);
  const session = input.session_id ?? 'rucne';
  if (failed.length === 0) {
    writeFileSync(okFile, print);
    blocks(cache, session, 0);
    console.error(`rychlá kontrola: v pořádku (${files.length} souborů, ${secs} s).`);
    return 0;
  }
  const count = blocks(cache, session) + 1;
  blocks(cache, session, count);
  const report = failed
    .map((r) => `── ${r.name} ──\n${r.out.trim().split('\n').slice(-40).join('\n')}`)
    .join('\n');
  console.error(`Rychlá kontrola (Stop hook, ${secs} s) našla chyby – oprav je, než skončíš:\n${report}`);
  if (count > MAX_BLOCKS) {
    console.error(`(Už ${count - 1}× po sobě – konec tahu se pouští; chyby uveď ve zprávě uživateli.)`);
    blocks(cache, session, 0);
    return 0;
  }
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = await main();
