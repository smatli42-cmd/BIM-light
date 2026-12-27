// Hlídač změn v CI (docs/postup-ci-prepinace.md, průzkum docs/vyzkum-postup-ai.md 4.6 „ochrana proti podvádění“):
// v každém commitu rozsahu najde smazané a přeskočené testy, ubyté testy, změněné zlaté snímky a změnu SCHEMA_VERSION.
// Smazání / přeskočení testů a změna snímků projdou jen se zdůvodněním ve zprávě commitu („Testy: …“,
// „Snímky: …“), stejně tak ubytí příkazu ze seznamu tools/ui-prikazy.json („Rozhraní: …“); SCHEMA_VERSION smí v rozsahu změnit jen jeden commit, o +1.
// Test s odkazem na připomínku nebo pokyn uživatele smí ubýt jen s řádkem „Zrušil uživatel: <datum a jeho slova>“.
// Použití: node tools/hlidac-zmen.mjs <základ> <vrchol>
//          node tools/hlidac-zmen.mjs --soubeh-schema <základ> <main> <vrchol>   (sloučení větve do main)
//          node tools/hlidac-zmen.mjs --prace <vrchol>   (pracovní verze má formát dat posledního vydání)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { lostUserTests, userCancelled } from './hlidac-pripominek.mjs';

export const SCHEMA_FILE = 'packages/core/src/model/types.ts';
export const RELEASES_FILE = 'packages/core/src/persistence/releases.ts';
const TEST_FILE = /\.(test|spec)\.(ts|tsx|mjs)$/;
const GOLDEN = /^tools\/vzory\/zlate-snimky|-snapshots\//;
/** Seznam příkazů, které jde spustit z rozhraní (tools/ui-prikazy.mjs). */
const UI_LIST = 'tools/ui-prikazy.json';
const SKIP = /\b(it|test|describe)\.(skip|only|fixme|todo)\b|\.(skipIf|runIf)\(/;
const DECL = /^\s*(it|test)(\.[a-zA-Z]+(\([^)]*\))?)*\s*\(/;

/** Zdůvodnění ve zprávách commitů: „Testy: …“ (smazané, přeskočené, ubyté testy), „Snímky: …“ (zlaté snímky).
 *  Stačí i volnější věta, která test / snímek a důvod zmíní (např. „rozdělení testů …“, „nové zlaté snímky“). */
export function justification(messages) {
  const text = messages.join('\n');
  return {
    tests:
      /^\s*testy:/im.test(text) ||
      (/test/i.test(text) &&
        /smaz|přeskoč|preskoc|skip|karant|odstran|zruš|přesun|rozděl|sloučen|nahrazen/i.test(text)),
    golden: /^\s*snímky:/im.test(text) || /snímk|snimk|snapshot|otisk/i.test(text),
    ui: /^\s*rozhraní:\s*\S/im.test(text),
    user: userCancelled(text),
  };
}

/** Rozbor rozdílu: `nameStatus` z `git diff --name-status -M`, `patch` z `git diff -U0` (jen testové soubory). */
export function analyze(nameStatus, patch) {
  const deleted = [];
  const golden = [];
  for (const line of nameStatus.split('\n').filter(Boolean)) {
    const [status, ...paths] = line.split('\t');
    if (status === 'D' && TEST_FILE.test(paths[0])) deleted.push(paths[0]);
    if (paths.some((p) => GOLDEN.test(p))) golden.push(paths.at(-1));
  }
  const skipped = [];
  let file = '';
  let declared = 0;
  for (const line of patch.split('\n')) {
    if (line.startsWith('+++ ')) file = line.replace(/^\+\+\+ (b\/)?/, '');
    else if (line.startsWith('+') && !line.startsWith('+++')) {
      if (SKIP.test(line)) skipped.push(`${file}: ${line.slice(1).trim()}`);
      if (DECL.test(line.slice(1))) declared++;
    } else if (line.startsWith('-') && !line.startsWith('---') && DECL.test(line.slice(1))) declared--;
  }
  return { deleted, skipped, golden, testDelta: declared };
}

/** Příkazy, které v rozdílu (`git diff -U0`) seznamu tools/ui-prikazy.json ubyly. */
export function lostCommands(patch) {
  const names = (sign) =>
    patch.split('\n').flatMap((l) => new RegExp(`^\\${sign}\\s*"([^"]+)"`).exec(l)?.[1] ?? []);
  const kept = new Set(names('+'));
  return names('-').filter((n) => !kept.has(n));
}

/** Hodnota SCHEMA_VERSION ze zdrojového textu (null = nenalezena). */
export function schemaValue(source) {
  const m = /export const SCHEMA_VERSION = (\d+);/.exec(source ?? '');
  return m ? Number(m[1]) : null;
}

/** Problémy rozsahu; prázdné = v pořádku. */
export function problems(found, why, schema) {
  const out = [];
  if (!why.tests) {
    if (found.deleted.length) out.push(`Smazané testové soubory bez zdůvodnění: ${found.deleted.join(', ')}`);
    if (found.skipped.length) out.push(`Přeskočené testy bez zdůvodnění: ${found.skipped.join(' | ')}`);
    if (found.testDelta < 0) out.push(`Ubylo ${-found.testDelta} testů (it / test) bez zdůvodnění.`);
  }
  if (!why.user && found.lostUser?.length)
    out.push(
      `Ubyly testy připomínek uživatele bez řádku „Zrušil uživatel: <datum a jeho slova>“ (Testy: nestačí): ` +
        found.lostUser.join(' | '),
    );
  if (!why.golden && found.golden.length)
    out.push(`Změněné zlaté snímky bez zdůvodnění: ${found.golden.join(', ')}`);
  if (!why.ui && found.lostUi?.length)
    out.push(`Z rozhraní ubyly příkazy bez zdůvodnění „Rozhraní: …“: ${found.lostUi.join(', ')}`);
  if (schema.commits > 1) out.push(`SCHEMA_VERSION mění ${schema.commits} commity – smí jen jeden.`);
  if (
    schema.from !== null &&
    schema.to !== null &&
    schema.to !== schema.from &&
    schema.to !== schema.from + 1
  )
    out.push(`SCHEMA_VERSION skočila z ${schema.from} na ${schema.to} – smí jen o +1.`);
  return out;
}

/** Pracovní verze: oprava nesmí změnit formát dat, změna formátu je nové vydání (docs/postup-ci-prepinace.md 8). */
export function releaseProblems(typesSource, releasesSource) {
  const schema = schemaValue(typesSource);
  const last = [...(releasesSource ?? '').matchAll(/\bschema: (\d+)/g)].at(-1)?.[1];
  if (last === undefined)
    return [`Větev prace nemá žádné vydání (${RELEASES_FILE}) – nejdřív npm run vydani.`];
  if (Number(last) === schema) return [];
  return [
    `Formát dat ${schema} není formát posledního vydání (${last}) – vydej novou verzi (npm run vydani).`,
  ];
}

const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
const show = (rev, path) => {
  try {
    return git('show', `${rev}:${path}`);
  } catch {
    return null;
  }
};

/** Kolik commitů v rozsahu mění řádek SCHEMA_VERSION a z jaké hodnoty na jakou. */
export function schemaChange(base, head) {
  const log = git(
    'log',
    '--format=%H',
    '-G',
    'export const SCHEMA_VERSION =',
    `${base}..${head}`,
    '--',
    SCHEMA_FILE,
  );
  return {
    commits: log.split('\n').filter(Boolean).length,
    from: schemaValue(show(base, SCHEMA_FILE)),
    to: schemaValue(show(head, SCHEMA_FILE)),
  };
}

/** Testy připomínek uživatele, které commit ubral (stav testových souborů před ním a po něm). */
const lostUserIn = (sha, tests) => {
  const texts = (rev) => tests.flatMap((p) => show(rev, p) ?? []);
  return lostUserTests(texts(`${sha}^`), texts(sha));
};

/** Rozbor jednoho commitu (proti prvnímu rodiči) a jeho zprávy. */
function checkCommit(sha) {
  const nameStatus = git('diff', '--name-status', '-M', `${sha}^`, sha);
  const tests = nameStatus
    .split('\n')
    .flatMap((l) => l.split('\t').slice(1))
    .filter((p) => TEST_FILE.test(p));
  const patch = tests.length ? git('diff', '-U0', '-M', `${sha}^`, sha, '--', ...new Set(tests)) : '';
  const found = {
    ...analyze(nameStatus, patch),
    lostUser: lostUserIn(sha, [...new Set(tests)]),
    lostUi: lostCommands(git('diff', '-U0', `${sha}^`, sha, '--', UI_LIST)),
  };
  const why = justification([git('log', '-1', '--format=%B', sha)]);
  return problems(found, why, { commits: 0, from: null, to: null }).map((p) => `${sha.slice(0, 8)}: ${p}`);
}

/** Zdůvodnění se hledá u každého commitu zvlášť – jeden „Testy: …“ nepokryje cizí commity rozsahu. */
function checkRange(base, head) {
  const commits = git('rev-list', '--reverse', '--no-merges', `${base}..${head}`).split('\n').filter(Boolean);
  const schema = schemaChange(base, head);
  console.log(
    `Hlídač změn ${base.slice(0, 8)}..${head.slice(0, 8)}: ${commits.length} commitů, ` +
      `SCHEMA_VERSION ${schema.from} → ${schema.to} (${schema.commits} commit).`,
  );
  const none = { deleted: [], skipped: [], golden: [], testDelta: 0 };
  return [...commits.flatMap(checkCommit), ...problems(none, justification([]), schema)];
}

/** Větev i `main` od společného základu změnily SCHEMA_VERSION → přestavění by tiše spojilo dva formáty. */
function checkSchemaRace(base, main, head) {
  const onMain = schemaChange(base, main).commits;
  const onBranch = schemaChange(base, head).commits;
  return onMain && onBranch
    ? [
        `SCHEMA_VERSION změnil mezitím i main – přestav větev ručně (git pull --rebase origin main), zvyš verzi znovu ` +
          `o +1 nad hodnotu v main a pushni.`,
      ]
    : [];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const found =
    args[0] === '--soubeh-schema'
      ? checkSchemaRace(...args.slice(1))
      : args[0] === '--prace'
        ? releaseProblems(show(args[1], SCHEMA_FILE), show(args[1], RELEASES_FILE))
        : checkRange(args[0], args[1]);
  for (const p of found) console.log(`::error title=Hlídač změn::${p}`);
  if (found.length) {
    console.log(
      'Zdůvodnění patří do zprávy commitu: řádek „Testy: …“, „Snímky: …“, „Rozhraní: …“ nebo „Zrušil uživatel: …“ (docs/postup-ci-prepinace.md).',
    );
    process.exitCode = 1;
  }
}
