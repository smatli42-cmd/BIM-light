// Měření (průzkum postupu 4.9): lead time = doba od vzniku commitu (autorské datum, rebase ho zachová) po
// první úspěšné nasazení webu z `main`, které commit obsahuje (DORA „lead time for changes“). Medián a p90
// po dnech, počet nasazení a běhy CI (úspěch / zrušeno / chyba – zrušené a opakované běhy = kolize).
//
//   npm run lead-time               posledních 7 dní
//   npm run lead-time -- --dni 14   jiné okno
//
// Data: běhy GitHub Actions z veřejného API (bez tokenu 60 dotazů/h; skript udělá 1–3 dotazy; GITHUB_TOKEN
// nebo GH_TOKEN, je-li nastaven, se použije) a commity z místního gitu (`git fetch` předem).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Běh nasazení se jmenuje „Nasazení webu po main / nahled“; oba nasadí aktuální main (head_sha). */
const DEPLOY = 'Nasazení webu';
const CI = 'CI';
const MAX_PAGES = 3;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

/** owner/repo z adresy origin (https i ssh). */
export function repoOf(url) {
  const m = /github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/.exec(url.trim());
  if (!m) throw new Error(`Nepoznám repozitář GitHubu z adresy ${url}`);
  return m[1];
}

export function median(xs) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function percentile(xs, p) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
}

/** „38 min“, „2 h 05“, „1 d 3 h“. */
export function fmt(minutes) {
  if (!Number.isFinite(minutes)) return '–';
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  return `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`;
}

/**
 * Lead time commitů: úspěšná nasazení po řadě; každé „nasadí“ commity, které předchozí ještě nemělo.
 * `newCommits(sha, before)` vrátí [{sha, authored: ms}] dosažitelné z sha a ne z `before`.
 */
export function leadTimes(deploys, newCommits) {
  const done = [];
  const out = [];
  for (const d of [...deploys].sort((a, b) => a.at - b.at)) {
    for (const c of newCommits(d.sha, done))
      out.push({ ...c, deployed: d.at, minutes: (d.at - c.authored) / 60000 });
    done.push(d.sha);
  }
  return out;
}

/**
 * Úspěšná nasazení: běhy „Nasazení webu …“; před prvním z nich (do 2026-12-09 19:00) nasazovala web přímo
 * úloha v CI, takže tam se počítá úspěšná CI.
 */
export function deployRuns(runs) {
  const ok = runs.filter((r) => r.conclusion === 'success');
  const pages = ok.filter((r) => r.name.startsWith(DEPLOY));
  const first = Math.min(...pages.map((r) => r.at));
  return [...pages, ...ok.filter((r) => r.name === CI && r.at < first)];
}

const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Úkol ≈ dávka jednoho nasazení: od nejstaršího nově nasazeného commitu (první commit větve) po nasazení. */
export function batchLeads(commits) {
  const by = new Map();
  for (const c of commits) by.set(c.deployed, Math.max(by.get(c.deployed) ?? 0, c.minutes));
  return [...by.entries()].map(([deployed, minutes]) => ({ deployed, minutes }));
}

const emptyRow = () => ({ leads: [], batches: [], deploys: 0, ci: { ok: 0, cancel: 0, fail: 0 } });

/** Souhrn po dnech nasazení: commity a úkoly (medián), nasazení, CI úspěch / zrušeno / chyba. */
export function summarize(commits, deploys, ciRuns, fromMs) {
  const days = new Map();
  const row = (d) => days.get(d) ?? days.set(d, emptyRow()).get(d);
  const mine = commits.filter((c) => c.authored >= fromMs);
  for (const c of mine) row(day(c.deployed)).leads.push(c.minutes);
  for (const b of batchLeads(mine)) row(day(b.deployed)).batches.push(b.minutes);
  for (const d of deploys) if (d.at >= fromMs) row(day(d.at)).deploys++;
  for (const r of ciRuns) {
    if (r.at < fromMs) continue;
    const k = r.conclusion === 'success' ? 'ok' : r.conclusion === 'cancelled' ? 'cancel' : 'fail';
    row(day(r.at)).ci[k]++;
  }
  return [...days.entries()].sort(([x], [y]) => (x < y ? -1 : 1));
}

const cols = (label, leads, batches, deploys, ci) =>
  `${label.padEnd(11)} ${String(leads.length).padStart(7)}  ${fmt(median(leads)).padEnd(9)} ` +
  `${fmt(percentile(leads, 90)).padEnd(9)} ${fmt(median(batches)).padEnd(10)} ${String(deploys).padStart(8)}  ${ci}`;

/** Krátká tabulka pro koordinátora. */
export function report(rows) {
  const lines = ['den         commitů  medián    p90       úkol*      nasazení  CI ok/zrušeno/chyba'];
  const all = emptyRow();
  for (const [d, r] of rows) {
    lines.push(cols(d, r.leads, r.batches, r.deploys, `${r.ci.ok}/${r.ci.cancel}/${r.ci.fail}`));
    all.leads.push(...r.leads);
    all.batches.push(...r.batches);
    all.deploys += r.deploys;
    for (const k of ['ok', 'cancel', 'fail']) all.ci[k] += r.ci[k];
  }
  lines.push(
    cols('celkem', all.leads, all.batches, all.deploys, `${all.ci.ok}/${all.ci.cancel}/${all.ci.fail}`),
  );
  lines.push('* úkol = medián doby od nejstaršího commitu dávky (≈ první commit větve) po její nasazení');
  return lines.join('\n');
}

async function fetchRuns(repo, sinceDay) {
  const token = process.env['GITHUB_TOKEN'] ?? process.env['GH_TOKEN'];
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'lead-time-script' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const runs = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url =
      `https://api.github.com/repos/${repo}/actions/runs?branch=main&status=completed&per_page=100` +
      `&page=${page}&created=%3E%3D${sinceDay}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    runs.push(...body.workflow_runs);
    if (body.workflow_runs.length < 100) break;
  }
  return runs.map((r) => ({
    name: r.name,
    sha: r.head_sha,
    conclusion: r.conclusion,
    at: Date.parse(r.updated_at),
  }));
}

const gitNew = (sha, before) => {
  try {
    const out = git('log', '--no-merges', '--format=%H %at', sha, '--not', ...before);
    return out
      ? out.split('\n').map((l) => {
          const [h, t] = l.split(' ');
          return { sha: h, authored: Number(t) * 1000 };
        })
      : [];
  } catch {
    return []; // commit z API, který místní git nezná (chybí git fetch)
  }
};

async function main() {
  const i = process.argv.indexOf('--dni');
  const daysBack = i > 0 ? Number(process.argv[i + 1]) : 7;
  const fromMs = Date.now() - daysBack * 86400000;
  const repo = repoOf(git('remote', 'get-url', 'origin'));
  // O 2 dny dřív: první nasazení v okně potřebuje předchozí, aby si nepřivlastnilo celou historii.
  const runs = await fetchRuns(repo, day(fromMs - 2 * 86400000));
  const deploys = deployRuns(runs);
  const ci = runs.filter((r) => r.name === CI);
  const commits = leadTimes(deploys, gitNew).filter((c) => c.authored >= fromMs);
  console.log(
    `Lead time commit → web (${repo}, main, posledních ${daysBack} dní; ${runs.length} běhů z API)`,
  );
  console.log(report(summarize(commits, deploys, ci, fromMs)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main().catch((e) => {
    console.error(String(e.message ?? e));
    process.exit(1);
  });
