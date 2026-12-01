// Prohlížečové testy palety nástrojů (hlášení uživatele 2026-11-28): klik na ikonu vždy přepne nástroj
// i info box (po Střeše klik na Trám ukazoval dál vybranou střechu), Typy trámů otevře editor typů na
// záložce Trámy, nástroj Výběr má kurzor šipku (v řezu byla ručička), kreslení kříž.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, open } from './helpers.ts';

const TOOLS = [
  'select',
  'wall',
  'opening',
  'slab',
  'roof',
  'beam',
  'room',
  'section',
  'dimension',
  'levelDim',
];

const label = (page: Page, tool: string) =>
  page.getByTestId(`tool-${tool}`).getAttribute('aria-label') as Promise<string>;

test('hlášení uživatele 2026-11-28 / paleta: klik na ikonu přepne nástroj i info box pro všechny dvojice', async ({
  page,
}) => {
  // 90 dvojic nástrojů: samotný běh ~15 s, při plné paralelní sadě přesáhl výchozích 30 s.
  test.setTimeout(90_000);
  await open(page);
  for (const from of TOOLS)
    for (const to of TOOLS) {
      if (from === to) continue;
      await page.getByTestId(`tool-${from}`).click();
      await page.getByTestId(`tool-${to}`).click();
      await expect
        .poll(() => page.evaluate(() => window.__bim!.tool()), { message: `${from} → ${to}` })
        .toBe(to);
      await expect(page.getByTestId(`tool-${to}`)).toHaveAttribute('aria-pressed', 'true');
      if (to !== 'select') await expect(page.getByTestId('infobox-title')).toHaveText(await label(page, to));
    }
});

test('hlášení uživatele 2026-11-28 / paleta: po nakreslené (vybrané) střeše klik na Trám ukáže nastavení trámu', async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-roof').click();
  // Obdélník střechy dvěma kliky (výchozí metoda), nová střecha zůstane vybraná.
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 3000);
  await expect
    .poll(() => page.evaluate(() => Object.values(window.__bim!.model().elements).length))
    .toBeGreaterThan(0);
  // Bez výběru by info box nástroje Trám ukázal i dřív – chyba byla s vybraným prvkem.
  await clickAt(page, 4000, 1500);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2000, 1500);
  await expect.poll(async () => (await page.evaluate(() => window.__bim!.selection())).roofs.length).toBe(1);
  await page.getByTestId('tool-beam').click();
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('beam');
  await expect(page.getByTestId('infobox-title')).toHaveText('Trám');
  await expect(page.getByTestId('new-beam-role')).toBeVisible();
});

test('hlášení uživatele 2026-11-28 / Typy trámů otevře editor typů na záložce Trámy s typem role', async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-types').click();
  await expect(page.getByTestId('type-kind-beams')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('beam-type-name')).toHaveValue('80/160 C24');
});

test('hlášení uživatele 2026-11-28 / kurzor: Výběr = šipka v půdorysu i řezu, kreslení v řezu = kříž', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-rez');
  await page.waitForFunction(() => !!window.__bim);
  const cursor = (id: string) => page.getByTestId(id).evaluate((c) => getComputedStyle(c).cursor);
  expect(['auto', 'default']).toContain(await cursor('drawing-canvas'));
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-select').click();
  await expect.poll(() => cursor('section-canvas')).toBe('default');
  await page.getByTestId('tool-beam').click();
  await expect.poll(() => cursor('section-canvas')).toBe('crosshair');
});
