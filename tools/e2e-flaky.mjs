// Náhodně padající testy v prohlížeči (fronta 70-1, docs/postup-ci-prepinace.md 5): CI test po pádu jednou
// zopakuje (retries: 1). Test, který napodruhé projde, je „flaky“ – tento skript ho z výsledků Playwright (JSON)
// ohlásí jako žluté upozornění v běhu CI, aby nezůstal nevidět. Kandidát do karantény (tools/karantena.json).
// Použití: node tools/e2e-flaky.mjs <apps/web/playwright-report/vysledky.json>
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Testy se stavem „flaky“ (prošly až při opakování) z výsledků reportéru JSON: „soubor › název“. */
export function flakyTests(report) {
  const out = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? [])
      for (const t of spec.tests ?? []) if (t.status === 'flaky') out.push(`${spec.file} › ${spec.title}`);
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of report.suites ?? []) walk(s);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv[2];
  if (file && existsSync(file)) {
    const flaky = flakyTests(JSON.parse(readFileSync(file, 'utf8')));
    for (const t of flaky)
      console.log(
        `::warning title=Náhodně padající test::${t} – prošel až napodruhé (karanténa: tools/karantena.json)`,
      );
    if (flaky.length && process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `### Náhodně padající testy\n\n${flaky.map((t) => `- ${t}`).join('\n')}\n`,
      );
  }
}
