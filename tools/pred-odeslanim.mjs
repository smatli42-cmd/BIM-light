// Před odesláním do auto/, nahledy/, main a prace (Husky pre-push): formátování, hlídač změn a typy. Je to za chvíli a na GitHubu
// kvůli tomu dřív padala celá kontrola po čtvrt hodině (1. 1. 2027: 8 z 18 pádů). Testy pouští CI.
// Vypnutí jen výjimečně: PRED_ODESLANIM=0.
import { execFileSync } from 'node:child_process';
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

const git = (root, ...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

/** Typy a formát čtou soubory ve složce, proto jen když se odesílá právě to, co v ní je. */
async function check(root, sha) {
  const base = git(root, 'merge-base', 'origin/main', sha);
  const files = git(root, 'diff', '--name-only', '--diff-filter=d', base, sha).split('\n').filter(Boolean);
  const jobs = [run(root, ['tools/hlidac-zmen.mjs', base, sha]).then((r) => [{ name: 'hlídač změn', ...r }])];
  const clean = git(root, 'rev-parse', 'HEAD') === sha && !git(root, 'status', '--porcelain', '-uno');
  if (clean && files.length) {
    const prettier = [
      join(root, 'node_modules/prettier/bin/prettier.cjs'),
      '--check',
      '--ignore-unknown',
      ...files,
    ];
    jobs.push(run(root, prettier).then((r) => [{ name: 'formátování (npm run format)', ...r }]));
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
