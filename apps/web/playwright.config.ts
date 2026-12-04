import { defineConfig, devices } from '@playwright/test';

const ci = !!process.env['CI'];
// CI sestaví aplikaci jednou a testy běží proti hotovému sestavení (revize 71-3); jinde si ho test sestaví sám.
const prebuilt = !!process.env['E2E_PREBUILT'];

// Testy běží proti sestavené stránce (vite preview), stejně jako na GitHub Pages.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // V CI navíc zpráva HTML se záznamem (trace) selhaného testu – při selhání se nahraje jako artefakt běhu.
  reporter: ci ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4317/BIM-light/',
    trace: ci ? 'on-first-retry' : 'off',
    screenshot: ci ? 'only-on-failure' : 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: prebuilt ? 'npm run preview' : 'npm run build && npm run preview',
    cwd: '.',
    url: 'http://localhost:4317/BIM-light/',
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
});
