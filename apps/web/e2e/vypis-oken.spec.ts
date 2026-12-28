// Prohlížečový test: výpis oken a výpis dveří s obrázky (pokyn uživatele 2026-12-26) – volby v okně výkazu, karty
// a tabulka, umístění na výkresy a export PDF. Ukázka vypis-oken, vymyšlená data.
import { readFileSync } from 'node:fs';
import { openPdf } from '../../../packages/mcp/src/pdf/read.ts';
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'vypis-oken';

async function openList(page: Page, name: string) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=vypis-oken');
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
  await openSection(page, 'contents');
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-schedule-${name}`).click();
  await expect(page.getByTestId('schedule-dialog')).toBeVisible();
}

test(`${T} 1–4: tabulka dveří s obrázky – vypnout, kóty, měřítko, strana, karty`, async ({ page }) => {
  await openList(page, 'Výpis dveří');
  await page.getByTestId('schedule-settings-toggle').click();
  const pics = page.getByTestId('schedule-picture');
  const rows = page.getByTestId('schedule-row-item');
  await expect(pics).toHaveCount(await rows.count());
  await expect(page.getByTestId('schedule-picture-head')).toHaveText('Schéma (ze strany otevírání)');
  const width = async () => (await pics.first().locator('svg').boundingBox())!.width;
  const before = await width();
  await page.getByTestId('schedule-picture-scale').selectOption('100');
  await expect.poll(width).toBeLessThan(before * 0.8);
  await page.getByTestId('schedule-picture-dims-none').click();
  await expect(pics.first().locator('text')).toHaveCount(0);
  await page.getByTestId('schedule-picture-dims-frame').click();
  await expect(pics.first().locator('text')).toHaveCount(2);
  await page.getByTestId('schedule-picture-side').selectOption('back');
  await expect(page.getByTestId('schedule-picture-head')).toHaveText('Schéma (z druhé strany)');
  await page.getByTestId('schedule-picture-on').uncheck();
  await expect(pics).toHaveCount(0);
  const count = await rows.count();
  await page.getByTestId('schedule-form-cards').click();
  await expect(page.getByTestId('schedule-card')).toHaveCount(count);
  await page.getByTestId('schedule-picture-on').check();
  await expect(pics).toHaveCount(count);
  // Velké měřítko: karta se roztáhne, obrázek se neořízne.
  await page.getByTestId('schedule-picture-scale').selectOption('20');
  const cut = await page
    .getByTestId('schedule-card')
    .evaluateAll((cards) => cards.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent));
  expect(cut).toEqual([]);
  await page.getByTestId('schedule-settings-toggle').click();
  await expect(page.getByTestId('schedule-settings')).toHaveCount(0);
  const def = (await model(page)).schedules['schedule-doors']!;
  expect(def).toMatchObject({
    form: 'cards',
    picture: { on: true, scale: 20, dims: 'frame', side: 'back' },
  });
});

test(`${T} 5: karty oken → Umístit na výkresy otevře list; v PDF je výpis vektorově`, async ({ page }) => {
  await openList(page, 'Výpis oken');
  await expect(page.getByTestId('schedule-card')).toHaveCount(12);
  const before = Object.keys((await model(page)).sheets).length;
  await page.getByTestId('schedule-to-sheet').click();
  await expect.poll(async () => Object.keys((await model(page)).sheets).length).toBe(before + 1);
  await page.getByTestId('sheet-export-pdf').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('pdf-run').first().click(),
  ]);
  const doc = await openPdf(new Uint8Array(readFileSync((await download.path())!)));
  const first = await doc.getPage(1);
  const text = (await first.getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ');
  expect(text).toContain('HS portál');
  expect(text).toContain('Schéma (zvenku)');
  const { fnArray } = await first.getOperatorList();
  // 85 = paintImageXObject: obrázky výpisu nesmí být rastr.
  expect(fnArray).not.toContain(85);
});

test(`${T} 5: výpis na výkrese – karet v řadě a lomení tabulky v info boxu kresby`, async ({ page }) => {
  await openList(page, 'Výpis oken');
  await page.getByTestId('schedule-to-sheet').click();
  await expect(page.getByTestId('sheet-export-pdf')).toBeVisible();
  const last = async () => Object.values((await model(page)).sheets).at(-1)!;
  await page.getByTestId('ib-group-kre-head').click();
  await page.getByTestId('sheet-drawing-row').first().click();
  const field = page.getByTestId('sheet-schedule-per-row');
  await field.fill('6');
  await field.press('Enter');
  await expect.poll(async () => (await last()).drawings[0]!.source.layout?.perRow).toBe(6);
  await page.getByTestId('sheet-schedule-open').click();
  await expect(page.getByTestId('schedule-title')).toHaveText('Výpis oken');
});

test(`${T} 5: větší obrázky po umístění – na kresbě výkazu se nabídne doplnit další listy`, async ({
  page,
}) => {
  await openList(page, 'Výpis dveří');
  await page.getByTestId('schedule-to-sheet').click();
  await expect(page.getByTestId('sheet-export-pdf')).toBeVisible();
  const count = async () => Object.keys((await model(page)).sheets).length;
  const before = await count();
  await page.getByTestId('ib-group-kre-head').click();
  await page.getByTestId('sheet-drawing-row').first().click();
  await expect(page.getByTestId('sheet-schedule-continue')).toHaveCount(0);
  await page.getByTestId('sheet-schedule-open').click();
  await page.getByTestId('schedule-settings-toggle').click();
  await page.getByTestId('schedule-picture-scale').selectOption('25');
  await page
    .getByTestId('window-tabs')
    .getByRole('tab', { name: /· Výpis dveří/ })
    .click();
  // Přepnutí záložky výběr na výkrese zruší.
  await page.getByTestId('sheet-drawing-row').first().click();
  await page.getByTestId('sheet-schedule-continue').click();
  expect(await count()).toBeGreaterThan(before);
  await expect(page.getByTestId('sheet-schedule-continue')).toHaveCount(0);
});
