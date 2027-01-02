// Co smí běh CI vynechat (docs/postup-ci-prepinace.md 10). Náhled `nahledy/…` pouští jen dotčené testy jádra; větev
// `auto/…` (i vlak) se nekontroluje podruhé, jen když přesně tentýž strom souborů už celou kontrolou `auto/…` prošel.
// Rozhoduje otisk stromu z GitHubu, ne zpráva ani jméno větve. Cokoli nejasného = celá kontrola.
// Použití v CI: node tools/rozsah-kontroly.mjs >> "$GITHUB_OUTPUT"   → rezim=plna | nahled | vynechat
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Starší zelená kontrola neplatí: testy hlídají i data (termíny přepínačů, karantény) a stroje se mění. */
export const PLATNOST_H = 24;
/** Krok, který v úloze jádra pouští celou sadu; na náhledu je přeskočený (ci.yml). */
export const CELA_SADA = 'Testy jádra (Vitest)';
const parts = (name, n) => Array.from({ length: n }, (_, i) => `${name} ${i + 1}/${n}`);
export const JADRO = parts('Testy jádra', 4);
/** Úlohy, které dohromady tvoří celou kontrolu. */
export const CELA = ['Statické kontroly', 'Hlídač změn', ...JADRO, ...parts('Testy v prohlížeči', 8)];

const AUTO = /^auto\/./;

/** Byla kontrola plná? Vrátí, co chybí, nebo null. Čte skutečné úlohy a kroky běhu, ne jeho popis. */
export function missing(jobs) {
  for (const name of CELA) {
    const same = jobs.filter((j) => j.name === name);
    if (same.length !== 1 || same[0].conclusion !== 'success') return name;
  }
  for (const name of JADRO) {
    const step = jobs.find((j) => j.name === name).steps?.find((s) => s.name === CELA_SADA);
    if (step?.conclusion !== 'success') return `${name}: celá sada`;
  }
  return null;
}

/** Dřívější běhy `auto/…` nad tímtéž stromem, nejnovější první (bez právě běžícího). */
const sameTree = (runs, tree, self) =>
  runs
    .filter(
      (r) => r.id !== self && r.tree === tree && AUTO.test(r.branch ?? '') && r.event !== 'pull_request',
    )
    .sort((a, b) => b.id - a.id);

/** Platí za kontrolu tohoto stromu dřívější běh? `{ run }`, nebo `{ why }` = proč ne. */
export async function proof({ runs, tree, self, now, jobsOf }) {
  if (!/^[0-9a-f]{40}$/.test(tree)) return { why: 'otisk stromu souborů se nepodařilo zjistit' };
  const [last] = sameTree(runs, tree, self);
  if (!last) return { why: 'tentýž strom souborů ještě kontrolou `auto/…` neprošel' };
  // Rozhoduje nejnovější běh: spadl-li týž strom po dřívější zelené, zelené se nevěří.
  if (last.status !== 'completed')
    return { why: `kontrola téhož stromu (běh ${last.number}) ještě neskončila` };
  if (last.conclusion !== 'success') return { why: `kontrola téhož stromu (běh ${last.number}) neprošla` };
  const age = now - Date.parse(last.updated);
  if (!(age < PLATNOST_H * 3_600_000)) return { why: `kontrola téhož stromu je starší než ${PLATNOST_H} h` };
  const gap = missing(await jobsOf(last.id));
  if (gap) return { why: `běh ${last.number} nebyl celá kontrola (chybí ${gap})` };
  return { run: last };
}

/** Rozhodnutí o běhu: `{ rezim, text }`; text jde česky do shrnutí běhu. */
export async function decide({ ref, event, ...rest }) {
  const branch = ref.replace(/^refs\/heads\//, '');
  if (/^nahledy\/./.test(branch) && event === 'push')
    return {
      rezim: 'nahled',
      text: 'Zkrácená kontrola náhledu. **Vynechané jsou testy v prohlížeči** a testy jádra, kterých se změna netýká. Celá kontrola proběhne při sloučení přes `auto/…`.',
    };
  if (!AUTO.test(branch) || !['push', 'workflow_dispatch'].includes(event))
    return { rezim: 'plna', text: 'Celá kontrola.' };
  const { run, why } = await proof(rest);
  if (!run) return { rezim: 'plna', text: `Celá kontrola: ${why}.` };
  return {
    rezim: 'vynechat',
    text: `**Vynechané jsou statické kontroly, testy jádra i testy v prohlížeči.** Tentýž strom souborů (\`${rest.tree.slice(0, 12)}\`) už celou kontrolou prošel v běhu [${run.number}](${run.url}) větve \`${run.branch}\`. Hlídač změn běží, čte zprávy commitů.`,
  };
}

const gh = (query, jq) =>
  execFileSync('gh', ['api', query, '--jq', jq], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

async function ask(env) {
  const runs = `repos/${env.GITHUB_REPOSITORY}/actions`;
  const auto = env.GITHUB_REF.startsWith('refs/heads/auto/');
  return decide({
    ref: env.GITHUB_REF,
    event: env.GITHUB_EVENT_NAME,
    tree: execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim(),
    self: Number(env.GITHUB_RUN_ID),
    now: Date.now(),
    runs: auto
      ? gh(
          `${runs}/workflows/ci.yml/runs?per_page=100`,
          '.workflow_runs[] | {id, number: .run_number, status, conclusion, event, branch: .head_branch, tree: .head_commit.tree_id, updated: .updated_at, url: .html_url}',
        )
      : [],
    jobsOf: async (id) =>
      gh(
        `${runs}/runs/${id}/jobs?per_page=100`,
        '.jobs[] | {name, conclusion, steps: [.steps[]? | {name, conclusion}]}',
      ),
  });
}

/** Výpadek GitHubu nebo chyba tady nesmí nic vynechat ani běh shodit. */
export const safely = (asked) =>
  asked.catch((e) => ({ rezim: 'plna', text: `Celá kontrola: rozsah se nepodařilo zjistit (${e.message.split('\n')[0]}).` })); // prettier-ignore

async function main(env) {
  const { rezim, text } = await safely(ask(env));
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `### Rozsah kontroly\n\n${text}\n`);
  console.log(`rezim=${rezim}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.env);
