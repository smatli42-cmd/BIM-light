// Které sestavení jde na GitHub Pages (docs/navrh-rychlejsi-prace.md 2.2, docs/postup-ci-prepinace.md). CI po
// zelených kontrolách uloží sestavení jako artefakt `web-main` / `web-nahled` / `web-nahled-<jméno>`; nasazení
// (.github/workflows/pages.yml) z nich skládá web. `web-main` vzniká i v běhu větve `auto/…`, ale až po úspěšném
// sloučení do main (úloha Sloučení do main v ci.yml).
// Použití: node tools/pages-pick.mjs <větev> <odpověď API actions/artifacts.json> → id běhu nebo nic.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Patří běh k větvi? Pro `main` i běhy větví `auto/…` (sestavení `web-main` nahrají jen po sloučení). */
const ofBranch = (head, branch) => head === branch || (branch === 'main' && head?.startsWith('auto/'));

/**
 * Nejnovější běh CI dané větve, jehož sestavení ještě existuje. Rozhoduje číslo běhu, ne čas nahrání
 * (starší běh může doběhnout později). Běhy z cizí kopie repa (fork) se neberou.
 */
export function pickRun(artifacts, branch) {
  const runs = artifacts
    .filter((a) => !a.expired && ofBranch(a.workflow_run?.head_branch, branch))
    .filter((a) => a.workflow_run.head_repository_id === a.workflow_run.repository_id)
    .map((a) => a.workflow_run.id);
  return runs.length ? Math.max(...runs) : null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [branch, file] = process.argv.slice(2);
  const run = pickRun(JSON.parse(readFileSync(file, 'utf8')).artifacts, branch);
  if (run !== null) console.log(run);
}
