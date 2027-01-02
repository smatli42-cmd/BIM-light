// Které testy pustit na náhledu `nahledy/…` (docs/postup-ci-prepinace.md 10). Všechny testy, ke kterým vede z jádra
// nějaká cesta importů, jsou skoro celá sada: každá ukázka staví model přes všechny příkazy. Proto se ve jádru berou
// testy ze stejné složky a testy, které změněný soubor používají nejvýš přes jeden další; k tomu vždy zlaté snímky,
// převody vydání, ostatní hlídače a most k AI. Kde by takový výběr nebyl spolehlivý, běží celá sada. `auto/…` ji má vždy.
// Použití v CI: node tools/dotcene-testy.mjs <základ> <soubor se seznamem>   (potřebuje npm ci)
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changesRun, distances, graph } from './graf-importu.mjs';
import { delka } from './rozdeleni-testu.mjs';

/** Nejdelší cesta od testu ke změněnému souboru jádra (test → soubor → změněný soubor). */
export const DOSAH = 2;
/** Soubor, který přímo používá tolik složek, je sdílený základ: jeho změna se může projevit kdekoli. */
export const SDILENY = 20;
/** Nápovědu čte web celou přes `import.meta.glob`, graf ji nevidí. */
const HELP = 'apps/web/src/help/pages.ts';

const CORE = 'packages/core/src/';
const TEST = /\.test\.(tsx?|mjs)$/;
const CODE = /\.(tsx?|mjs)$/;
/** Test, který čte soubory z disku: čí změna se ho týká, z importů poznat nejde. */
const READS = /\bnode:(fs|child_process)\b|\bimport\.meta\.glob\b/;
/** Nastavení testů, balíčků a překladu a skripty, které testy vybírají a řadí. */
const SETTINGS =
  /(^|\/)(package(-lock)?\.json|tsconfig[^/]*\.json|(vite|vitest)\.config\.\w+|\.nvmrc|\.npmrc)$|^\.github\/|^tools\/(rozdeleni-testu|testy-izolovane|delky-testu-vypis|dotcene-testy|graf-importu)\.mjs$|\/(fresh-modules-setup|integrity-setup|clip-guard)\.ts$/;
/** Nemá vliv na testy jádra: dokumenty, testy v prohlížeči a nastavení nástrojů. */
const OUTSIDE =
  /^docs\/|^apps\/web\/e2e\/|^\.claude\/|^\.husky\/|^[^/]+\.md$|^\.[^/]+$|^eslint\.config\.|\.d\.ts$/;
/** Data hlídačů a styly čtou jen testy, které běží vždy. */
const GUARDED = /^tools\/|\.css$/;

export const isTest = (f) => TEST.test(f) && /^(packages|apps|tools)\//.test(f) && !f.includes('/e2e/');
/** Most k AI (packages/mcp) pouští příkazy celého jádra, krátká cesta importů to nevystihne. */
export const alwaysRuns = (f, text) => /^(tools|packages\/mcp)\//.test(f) || READS.test(text);

/** Kolik různých složek soubor přímo používá (testy se nepočítají). */
export function users(uses, changed) {
  const out = new Map(changed.map((f) => [f, new Set()]));
  for (const [file, used] of uses)
    if (!TEST.test(file)) for (const f of changed) if (used.has(f)) out.get(f).add(posix.dirname(file));
  return out;
}

/** Proč se má pustit celá sada; null = dotčené testy jde určit. */
function whyAll(changed, known, { uses, parsed, lost }) {
  const settings = changed.find((f) => SETTINGS.test(f));
  if (settings) return `mění se nastavení testů nebo balíčků (${settings})`;
  const odd = changed.find(
    (f) => !OUTSIDE.test(f) && !GUARDED.test(f) && !CODE.test(f) && known.has(f) && !used(uses, f),
  );
  if (odd) return `nejde poznat, koho se týká ${odd}`;
  if (lost.length) return `v grafu importů chybí cíl (${lost[0]})`;
  const effect = changed.find((f) => parsed.get(f)?.effect && !TEST.test(f) && !/\/e2e\//.test(f));
  if (effect) return `soubor něco provede už při načtení (${effect})`;
  const core = changed.filter((f) => f.startsWith(CORE) && !TEST.test(f));
  for (const [f, dirs] of users(uses, core))
    if (dirs.size >= SDILENY) return `mění se sdílený základ: ${f} používá ${dirs.size} složek`;
  return null;
}

const used = (uses, file) => [...uses.values()].some((u) => u.has(file));

/** Vybere testy: `{ all: důvod }`, nebo `{ tests }`. `files` = soubory repa, `changed` = změněné i smazané,
 *  `before` = text před změnou (nový soubor ho nemá). */
export function affected({ files, changed: all, read, exportsOf, before = () => undefined }) {
  const known = new Set(files);
  const changed = all.filter((f) => changesRun(f, before(f), known.has(f) ? read(f) : undefined));
  const g = graph(
    files.filter((f) => /^(packages|apps|tools)\//.test(f) && !f.endsWith('.d.ts')),
    read,
    exportsOf,
  );
  const why = whyAll(changed, known, g);
  if (why) return { all: why };
  const sources = changed.filter((f) => known.has(f) && !OUTSIDE.test(f));
  if (changed.some((f) => f.startsWith('docs/napoveda/'))) sources.push(HELP);
  const hit = (test) => {
    const d = distances(g.uses, test);
    return sources.some(
      (f) =>
        d.has(f) &&
        (!f.startsWith(CORE) ||
          f.startsWith(`${CORE}testing/`) ||
          d.get(f) <= DOSAH ||
          posix.dirname(f) === posix.dirname(test)),
    );
  };
  const tests = files.filter(isTest);
  return { total: tests, tests: tests.filter((t) => alwaysRuns(t, read(t)) || hit(t)) };
}

/** Česky do shrnutí běhu: co se pustilo a co vynechalo. */
export function report({ all, tests, total }) {
  if (all) return `**Testy jádra: celá sada.** Důvod: ${all}.`;
  const time = (list) => list.reduce((s, t) => s + delka(t), 0);
  const share = Math.round((time(tests) / time(total)) * 100);
  return (
    `**Testy jádra: jen dotčené změnou, ${tests.length} z ${total.length} souborů** (asi ${share} % času). ` +
    `Vynechané (${total.length - tests.length}) změněné soubory nepoužívají přímo ani přes jeden další soubor; ` +
    'proběhnou při sloučení přes `auto/…`.'
  );
}

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    .split('\n')
    .filter(Boolean);

/** Starý text souboru; nový soubor ho nemá. */
function show(at) {
  try {
    return execFileSync('git', ['show', at], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return undefined;
  }
}

/** Chyba při výběru nesmí pustit méně testů ani shodit náhled. */
export function orAll(select) {
  try {
    return select();
  } catch (e) {
    return { all: `výběr testů selhal (${e.message.split('\n')[0]})` };
  }
}

function main(base, out) {
  const read = (f) => readFileSync(f, 'utf8');
  const result = orAll(() =>
    affected({
      files: git('-c', 'core.quotePath=false', 'ls-files'),
      // Bez hledání přejmenování: přejmenovaný soubor je smazaný a nový.
      changed: git('-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', base, 'HEAD'),
      read,
      before: (f) => show(`${base}:${f}`),
      exportsOf: (dir) => JSON.parse(read(`${dir}/package.json`)).exports,
    }),
  );
  writeFileSync(out, result.all ? '' : `${result.tests.join('\n')}\n`);
  const text = report(result);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY && process.env.SHRNUTI === '1')
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv[2], process.argv[3]);
