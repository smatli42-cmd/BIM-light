// Vzorový soubor staré verze (revize 03-1, 03-3): `node tools/vzory/make-sample.mjs <verze schématu>`.
// Najde poslední commit s danou verzí schématu, rozbalí jeho jádro do .tmp-vzor/ (uvnitř repa kvůli
// node_modules), uloží `fixture()` + `room()` tehdejším kódem do packages/core/src/persistence/vzory/
// (projekt `projekt-v<verze>.json` a jeho balíček zobrazení `zobrazeni-p<verze>.json`)
// a dočasnou složku smaže. Hotový vzor se už nikdy nepřepisuje; po přidání doplň otisky (old-files.test.ts).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const version = Number(process.argv[2]);
if (!Number.isInteger(version) || version < 1) throw new Error('Zadej verzi schématu, např. 13');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const next = git(
  'log',
  '--format=%h',
  '--reverse',
  `-GSCHEMA_VERSION = ${version + 1};`,
  '--',
  'packages/core/src',
);
const commit = next ? `${next.split('\n')[0]}^` : 'HEAD';
const tmp = join(root, '.tmp-vzor');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp);
try {
  const tar = join(tmp, 'core.tar');
  execFileSync('git', ['archive', '-o', tar, commit, 'packages/core/src'], { cwd: root });
  execFileSync('tar', ['-xf', 'core.tar'], { cwd: tmp });
  const dir = join(root, 'packages/core/src/persistence/vzory');
  const out = join(dir, `projekt-v${version}.json`);
  const display = join(dir, `zobrazeni-p${version}.json`);
  const hooks = new URL('./ts-hooks.mjs', import.meta.url).href;
  const save = fileURLToPath(new URL('./save-sample.mjs', import.meta.url));
  execFileSync('node', ['--import', hooks, save, tmp, out, display], { cwd: root, stdio: 'inherit' });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
