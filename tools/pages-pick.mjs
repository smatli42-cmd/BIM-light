// Které sestavení jde na GitHub Pages (docs/navrh-rychlejsi-prace.md 2.2, docs/postup-ci-prepinace.md). CI po
// zelených kontrolách uloží sestavení jako artefakt `web-main` / `web-nahled` / `web-nahled-<jméno>`; nasazení
// (.github/workflows/pages.yml) z nich skládá web. `web-main` vzniká i v běhu větve `auto/…`, ale až po úspěšném
// sloučení do main (úloha Sloučení do main v ci.yml).
// Pracovní verze (větev `prace`) se nebere z artefaktů – po 90 dnech by z webu zmizela. Její sestavení CI ukládá
// natrvalo k vydání `pracovni-verze` na GitHubu (Releases) jako `web-prace-<číslo běhu>.tgz`.
// Použití: node tools/pages-pick.mjs <větev> <odpověď API actions/artifacts.json> → id běhu nebo nic.
//          node tools/pages-pick.mjs --vydani <odpověď API releases/<id>/assets> → jméno souboru nebo nic.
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

/** Nejnovější celé sestavení pracovní verze mezi soubory vydání (podle čísla běhu); null = žádné. */
export function pickAsset(assets) {
  const builds = assets
    .filter((a) => a.state === 'uploaded')
    .flatMap((a) => /^web-prace-(\d+)\.tgz$/.exec(a.name)?.[1] ?? [])
    .map(Number);
  return builds.length ? `web-prace-${Math.max(...builds)}.tgz` : null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [branch, file] = process.argv.slice(2);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  // `gh api --paginate --slurp` vrací stránky jako pole polí.
  const found = branch === '--vydani' ? pickAsset(data.flat()) : pickRun(data.artifacts, branch);
  if (found !== null) console.log(found);
}
