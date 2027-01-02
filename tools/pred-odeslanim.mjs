// Před odesláním do auto/, nahledy/, main a prace (Husky pre-push): konflikt s main, hlídač změn, formátování, lint,
// typy a rychlé testy, které hlídají celek. Je to do minuty; na GitHubu se totéž zjistí až za čtvrt hodiny
// (rozbor 21 pádů z 1. 1. 2027). Zbytek testů pouští CI. Vypnutí jen výjimečně: PRED_ODESLANIM=0.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkTypes, run } from './rychla-kontrola.mjs';

const WATCHED = /^refs\/heads\/(auto\/|nahledy\/|main$|prace$)/;
const DELETED = /^0+$/;

/** Commity odesílané do větví s CI; vstup je řádek na větev: místní větev, její commit, větev na GitHubu, její commit. */
export const pushed = (stdin) => [
  ...new Set(
    stdin
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
      .filter(([, sha, remote]) => sha && !DELETED.test(sha) && WATCHED.test(remote ?? ''))
      .map(([, sha]) => sha),
  ),
];

const SNAPSHOT = /^tools\/vzory\/zlate-snimky\/(.+)\.json$/;

const SCENES = /^packages\/core\/src\/samples\/scenes-[\w-]+\.ts$/;
const keysIn = (text) => [...text.matchAll(/\bkey: '([\w-]+)'/g)].map((m) => m[1]);

/** Rychlé testy podle změněných souborů: otisky ukázek, které větev sama mění (i nové, kterým otisk chybí),
 *  a tvar formátu proti vydáním. */
export function quickTests(files, read = () => '') {
  const out = [];
  const scenes = files.filter((f) => SCENES.test(f)).flatMap((f) => keysIn(read(f)));
  const keys = [...new Set([...files.map((f) => SNAPSHOT.exec(f)?.[1]).filter(Boolean), ...scenes])];
  if (keys.length)
    out.push({ name: 'zlaté snímky', args: ['tools/golden-drawings', '-t', `ukázka „(${keys.join('|')})“`] });
  if (files.some((f) => /^packages\/core\/src\/.*\.ts$/.test(f) && !f.endsWith('.test.ts')))
    out.push({
      name: 'převody formátu (tools/prevody-formatu.json)',
      args: ['tools/vydani-prevody.test.mjs', '-t', 'žádné pole formátu nezmizelo'],
    });
  return out;
}

const git = (root, ...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

/** Nejde-li větev sloučit s main, CI by prošla a větev by se stejně nesloučila. */
const conflict = (root, sha) =>
  new Promise((done) =>
    execFile(
      'git',
      ['merge-tree', '--write-tree', '--name-only', 'origin/main', sha],
      { cwd: root },
      (e, out) => done([{ name: 'konflikt s main (git rebase origin/main)', ok: e?.code !== 1, out }]),
    ),
  );

/** Typy, lint, formát a testy čtou soubory ve složce, proto jen když se odesílá právě to, co v ní je. */
async function check(root, sha) {
  const base = git(root, 'merge-base', 'origin/main', sha);
  const files = git(root, 'diff', '--name-only', '--diff-filter=d', base, sha).split('\n').filter(Boolean);
  const job = (name, args) => run(root, args).then((r) => [{ name, ...r }]);
  const jobs = [conflict(root, sha), job('hlídač změn', ['tools/hlidac-zmen.mjs', base, sha])];
  const clean = git(root, 'rev-parse', 'HEAD') === sha && !git(root, 'status', '--porcelain', '-uno');
  if (clean && files.length) {
    const bin = (path) => join(root, 'node_modules', path);
    const code = files.filter((f) => /\.(ts|tsx|mjs|js)$/.test(f));
    const prettier = [bin('prettier/bin/prettier.cjs'), '--check', '--ignore-unknown', ...files];
    jobs.push(job('formátování (npm run format)', prettier));
    if (code.length) jobs.push(job('lint', [bin('eslint/bin/eslint.js'), '--quiet', ...code]));
    for (const t of quickTests(files, (f) => readFileSync(join(root, f), 'utf8')))
      jobs.push(job(t.name, [bin('vitest/vitest.mjs'), 'run', '--reporter=dot', ...t.args]));
    jobs.push(checkTypes(root, files));
  }
  return (await Promise.all(jobs)).flat();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && process.env['PRED_ODESLANIM'] !== '0') {
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel');
  const shas = pushed(readFileSync(0, 'utf8'));
  if (shas.length && !existsSync(join(root, 'node_modules/prettier')))
    console.log('Před odesláním: chybí node_modules (npm ci), kontrola se přeskočila.');
  else
    for (const sha of shas)
      for (const r of (await check(root, sha)).filter((x) => !x.ok)) {
        console.error(`\nPřed odesláním neprošlo: ${r.name}\n${r.out.trim().slice(-3000)}`);
        process.exitCode = 1;
      }
}
