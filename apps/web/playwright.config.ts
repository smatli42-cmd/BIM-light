import { defineConfig, devices } from '@playwright/test';
import { PREVIEW_PORT } from './e2e/worktree-port.ts';

const ci = !!process.env['CI'];
// CI sestaví aplikaci jednou a testy běží proti hotovému sestavení (revize 71-3); jinde si ho test sestaví sám.
const prebuilt = !!process.env['E2E_PREBUILT'];
// Karanténa náhodně padajících testů (značka @karantena, tools/karantena.json): hlavní běh je vynechá, CI je pouští
// zvlášť s E2E_KARANTENA=1 a výsledek neblokuje (docs/postup-ci-prepinace.md).
const quarantine = !!process.env['E2E_KARANTENA'];
// Port náhledu: v CI pevný, místně podle worktree (průzkum postupu 4.3) – dvě sessions s e2e najednou by jinak
// s reuseExistingServer testovaly cizí sestavení.
const url = `http://localhost:${PREVIEW_PORT}/BIM-light/`;

// Testy běží proti sestavené stránce (vite preview), stejně jako na GitHub Pages.
export default defineConfig({
  testDir: './e2e',
  ...(quarantine ? { grep: /@karantena/ } : { grepInvert: /@karantena/ }),
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // Stroj GitHubu má 4 jádra, výchozí polovina je nechává stát.
  ...(ci && { workers: 3 }),
  // V CI navíc zpráva HTML se záznamem (trace) selhaného testu – při selhání se nahraje jako artefakt běhu.
  reporter: ci
    ? [
        ['github'],
        ['html', { open: 'never', outputFolder: 'playwright-report' }],
        // Výsledky pro tools/e2e-flaky.mjs: test, který prošel až napodruhé, CI ohlásí (fronta 70-1).
        ['json', { outputFile: 'test-results/vysledky.json' }],
      ]
    : 'list',
  use: {
    baseURL: url,
    trace: ci ? 'on-first-retry' : 'off',
    screenshot: ci ? 'only-on-failure' : 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `${prebuilt ? '' : 'npm run build && '}npm run preview -- --port ${PREVIEW_PORT}`,
    cwd: '.',
    url,
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
});
