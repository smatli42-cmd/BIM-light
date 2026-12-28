// Společný vlak (docs/postup-ci-prepinace.md 9): čekající větve `auto/…` se poskládají za sebe na `main` do větve
// `auto/vlak-…` a CI otestuje všechny najednou. Sloučení a kontroly dělá beze změny ci.yml; tady se jen rozhoduje,
// kdy a co pustit. Pouští .github/workflows/vlak.yml vždy po jednom (skupina concurrency).
// Použití v CI: node tools/vlak.mjs [id běhu CI, který právě končí]   (potřebuje GH_TOKEN a GITHUB_REPOSITORY)
//               node tools/vlak.mjs --cestujici <commit>   (úloha sloučení; kód 1 = do main nepouštět)
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { SCHEMA_FILE } from './hlidac-zmen.mjs';

export const TRAIN = 'auto/vlak-';
/** Řádek seznamu cestujících v posledním (prázdném) commitu vlaku. */
const MEMBER = /^Větev: (auto\/\S+) ([0-9a-f]{40})$/gm;
const ACTIVE = (run) => run.status !== 'completed';

export const members = (message) => [...message.matchAll(MEMBER)].map((m) => ({ name: m[1], tip: m[2] }));

/** Cestující vlaku `sha`, jejichž větev už jeho verzi neobsahuje (přepsaná nebo smazaná). Commit navíc nevadí. */
export const changedRiders = (git, sha) =>
  members(git('log', '-1', '--format=%B', sha)).filter(
    (m) => !git.ok('merge-base', '--is-ancestor', m.tip, `refs/remotes/origin/${m.name}`),
  );

/** Git v pracovní složce; `ok` = jen zda příkaz prošel. */
export function gitIn(cwd) {
  const git = (...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git.ok = (...args) => {
    try {
      git(...args);
      return true;
    } catch {
      return false;
    }
  };
  return git;
}

const remoteBranches = (git) =>
  git(
    'for-each-ref',
    '--format=%(refname:strip=3) %(objectname) %(committerdate:unix)',
    'refs/remotes/origin/auto',
  )
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split(' '))
    .map(([name, tip, date]) => ({ name, tip, date: Number(date) }));

/** Smaže větev, jen dokud je na ní `tip` – novější commit, pushnutý mezitím, zůstane. */
const remove = (io, { name, tip }, why) => {
  io.log(`Mažu větev ${name}: ${why}.`);
  io.git.ok('push', `--force-with-lease=refs/heads/${name}:${tip}`, 'origin', `:refs/heads/${name}`);
};

/** Běhy CI přímo té větve (stejný commit může mít běh i pod jiným jménem, třeba z náhledu). */
const runsOf = async (io, { name, tip }) => (await io.runs(tip)).filter((r) => r.branch === name);

/** Cestující vlaků, které už jsou v main: jméno → otestovaný vrchol větve. */
function arrived(git) {
  const messages = git('log', 'origin/main', '-n', '50', '--grep=^Vlak:', '--format=%B%x00').split('\0');
  return messages.flatMap(members);
}

/** Smaže větve, jejichž obsah už v main je; vrátí ostatní (bez vlaků). */
function cleanUp(io) {
  const done = arrived(io.git);
  return remoteBranches(io.git).filter((b) => {
    if (b.name.startsWith(TRAIN)) return false;
    const inMain =
      io.git.ok('merge-base', '--is-ancestor', b.tip, 'origin/main') ||
      done.some((m) => m.name === b.name && m.tip === b.tip);
    if (inMain) remove(io, b, 'obsah je v main');
    return !inMain;
  });
}

/** Nedojetý vlak: čekat, pustit znovu, nebo po neúspěchu rozpojit na jednotlivé běhy. */
async function handleTrain(io, train) {
  const runs = await runsOf(io, train);
  if (runs.some((r) => ACTIVE(r) && r.id !== io.caller)) return io.log(`Vlak ${train.name} jede, čekám.`);
  if (!runs.length) return io.dispatch(train.name);
  // Stažený nebo přepsaný cestující: úloha sloučení vlak nepustila do main – ostatní pojedou novým vlakem.
  if (changedRiders(io.git, train.tip).length) {
    remove(io, train, 'cestující se během jízdy změnil');
    return false;
  }
  const riders = members(io.git('log', '-1', '--format=%B', train.tip));
  io.log(`::warning::Vlak ${train.name} neprošel – větve jedou jednotlivě.`);
  remove(io, train, 'neprošel');
  const now = remoteBranches(io.git);
  for (const r of riders)
    if (now.some((b) => b.name === r.name && b.tip === r.tip)) await io.dispatch(r.name);
}

/** Změnu workflow GitHub nedovolí přeskládat (token), proto nečeká a jede hned – jako před vlakem. */
const changesWorkflows = (git, tip) =>
  git('diff', '--name-only', `origin/main...${tip}`, '--', '.github/workflows') !== '';

/** Pustí větve měnící workflow a vrátí ostatní čekající. */
async function sendWorkflowBranches(io, waiting) {
  const rest = [];
  for (const b of waiting)
    if (changesWorkflows(io.git, b.tip)) await io.dispatch(b.name);
    else rest.push(b);
  return rest;
}

/** Commity větve, které ještě nejsou v main; po dřívějším vlaku jen ty nové. */
function baseOf(git, branch) {
  const rode = arrived(git).find(
    (m) => m.name === branch.name && git.ok('merge-base', '--is-ancestor', m.tip, branch.tip),
  );
  return rode?.tip ?? git('merge-base', 'origin/main', branch.tip);
}

/** Přeskládá commity větve na `onto` (ve vlastní pracovní složce, ať se nemění nástroje, které běží); null = konflikt. */
function stack(git, onto, base, tip) {
  git('checkout', '-q', '--detach', tip);
  if (git.ok('rebase', '--onto', onto, base)) return git('rev-parse', 'HEAD');
  git.ok('rebase', '--abort');
  return null;
}

const changesSchema = (git, base, tip) =>
  git('log', '--format=%H', '-G', 'export const SCHEMA_VERSION =', `${base}..${tip}`, '--', SCHEMA_FILE) !==
  '';

/** Poskládá čekající větve na main: `riders` jedou spolu, `solo` = první větev, která musí jet sama. */
function assemble(io, waiting) {
  const main = io.git('rev-parse', 'origin/main');
  let head = main;
  let schema = false;
  const riders = [];
  for (const branch of waiting) {
    const base = baseOf(io.git, branch);
    if (!io.guard(base, branch.tip)) {
      io.log(`::warning::${branch.name} nejede vlakem: neprošla hlídačem změn.`);
      if (!riders.length) return { main, head, riders, solo: branch };
      continue;
    }
    const changes = changesSchema(io.git, base, branch.tip);
    if (changes && schema) {
      io.log(`${branch.name} počká: formát dat už mění jiná větev vlaku.`);
      continue;
    }
    const next = stack(io.work, head, base, branch.tip);
    if (next === head) {
      // Po přeskládání nezbyl žádný commit: proti main je větev hotová, proti jiné větvi vlaku počká.
      if (head === main) remove(io, branch, 'její změny už v main jsou');
    } else if (next) {
      head = next;
      schema ||= changes;
      riders.push(branch);
    } else if (!stack(io.work, main, base, branch.tip)) {
      io.log(`::warning::${branch.name} má konflikt s main – přestav ji ručně.`);
      if (!riders.length) return { main, head, riders, solo: branch };
    } else io.log(`::warning::${branch.name} má konflikt s jinou větví vlaku – počká na další.`);
  }
  return { main, head, riders, solo: null };
}

/** Vyšle vlak z čekajících větví (jedna větev přímo na main jede rovnou, bez vlaku). */
async function depart(io, waiting) {
  const { main, head, riders, solo } = assemble(io, waiting);
  if (solo) return io.dispatch(solo.name);
  if (head === main) return io.log('Vlak je prázdný.');
  if (riders.length === 1 && riders[0].tip === head) return io.dispatch(riders[0].name);
  io.work('checkout', '-q', '--detach', head);
  const list = riders.map((b) => `Větev: ${b.name} ${b.tip}`).join('\n');
  io.work('commit', '-q', '--allow-empty', '--no-verify', '-m', `Vlak: ${riders.length} větví\n\n${list}`);
  const name = `${TRAIN}${io.id}`;
  io.work('push', '-q', 'origin', `HEAD:refs/heads/${name}`);
  io.log(`::notice::Vlak ${name}: ${riders.map((b) => b.name).join(', ')}.`);
  await io.dispatch(name);
}

/** Větve bez běhu CI na svém vrcholu (i neúspěšný běh = vyřízeno, jako dřív), nejstarší první. */
async function waitingOf(io, branches) {
  const out = [];
  for (const b of [...branches].sort((a, c) => a.date - c.date))
    if (!(await runsOf(io, b)).length) out.push(b);
  return out;
}

export async function run(io) {
  io.git('fetch', '-q', '--prune', 'origin');
  const branches = cleanUp(io);
  const train = remoteBranches(io.git).find((b) => b.name.startsWith(TRAIN));
  const waiting = await sendWorkflowBranches(io, await waitingOf(io, branches));
  if (train && io.git.ok('merge-base', '--is-ancestor', train.tip, 'origin/main'))
    remove(io, train, 'vlak dojel');
  else if (train && io.enabled && (await handleTrain(io, train)) !== false) return;
  const busy = (await io.autoRuns()).filter((r) => ACTIVE(r) && r.id !== io.caller);
  if (busy.length && io.enabled)
    return io.log(`Běží ${busy.map((r) => r.branch).join(', ')} – další čekají.`);
  if (!waiting.length) return io.log('Nic nečeká.');
  // Vypnutý vlak (tools/vlak.json) = dřívější chování: každá větev má hned vlastní běh.
  if (!io.enabled) for (const b of waiting) await io.dispatch(b.name);
  else await depart(io, waiting);
}

/** Skutečné napojení na GitHub (gh) a repozitář v aktuální složce. */
export function githubIo(repo, caller, enabled) {
  // Celé odpovědi mají přes 1 MB (nad limit execFileSync), proto z nich --jq nechá jen potřebné.
  const runs = (query) =>
    execFileSync(
      'gh',
      [
        'api',
        `repos/${repo}/actions/workflows/ci.yml/runs?${query}`,
        '--jq',
        '.workflow_runs[] | select(.event != "pull_request") | {id, status, branch: .head_branch}',
      ],
      { encoding: 'utf8' },
    )
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  const git = gitIn(process.cwd());
  const dir = mkdtempSync(join(tmpdir(), 'vlak-'));
  git('worktree', 'add', '-q', '--detach', dir);
  return {
    git,
    work: gitIn(dir),
    caller,
    enabled,
    id: process.env.GITHUB_RUN_ID ?? String(process.pid),
    log: (text) => console.log(text),
    runs: async (sha) => runs(`head_sha=${sha}&per_page=20`),
    autoRuns: async () => runs('per_page=100').filter((r) => r.branch?.startsWith('auto/')),
    dispatch: async (branch) => {
      console.log(`Spouštím CI větve ${branch}.`);
      execFileSync('gh', ['workflow', 'run', 'ci.yml', '--repo', repo, '--ref', branch], {
        stdio: 'inherit',
      });
      // API nový běh ukáže se zpožděním; bez čekání by ho další průchod pustil podruhé a první zrušil.
      const query = `branch=${encodeURIComponent(branch)}&per_page=5`;
      for (let i = 0; i < 10 && !runs(query).some(ACTIVE); i++) await sleep(3000);
    },
    guard: (base, tip) => {
      try {
        execFileSync('node', ['tools/hlidac-zmen.mjs', base, tip], { stdio: 'inherit' });
        return true;
      } catch {
        return false;
      }
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv[2] === '--cestujici') {
    const changed = changedRiders(gitIn(process.cwd()), process.argv[3]);
    for (const m of changed) console.log(`::warning::${m.name} se během jízdy vlaku změnila nebo zmizela.`);
    process.exit(changed.length ? 1 : 0);
  }
  const { default: config } = await import('./vlak.json', { with: { type: 'json' } });
  const caller = Number(process.argv[2]) || 0;
  await run(githubIo(process.env.GITHUB_REPOSITORY, caller, config.zapnuto));
}
