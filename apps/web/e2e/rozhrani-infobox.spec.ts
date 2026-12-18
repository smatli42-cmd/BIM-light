// Prohlížečový test: revize rozhraní R5 (?flags=rozhrani-infobox) – info box bez výběru ukáže nastavení
// pohledu nebo výkresu (maketa vlastnosti A), výkres bez vlastního pruhu vlastností, mřížka v nabídce F3.
// Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, wall } from './helpers.ts';

const T = 'navrh-revize-rozhrani R5';

async function openPlan(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=rozhrani-infobox');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
}

async function openSheet(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=rozhrani-infobox&ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText('S.01');
}

test(`${T}: bez výběru nastavení pohledu; vybraná stěna ukáže svoje vlastnosti`, async ({ page }) => {
  await openPlan(page);
  const box = page.getByTestId('infobox');
  await expect(box.getByTestId('ib-group-pohled')).toHaveClass(/open/);
  await expect(box.getByTestId('ib-view-scale')).toBeVisible();
  await expect(page.getByTestId('saved-view-bar')).toHaveCount(0);
  await box.getByTestId('ib-group-vrst-head').click();
  await expect(box.getByTestId('ib-dim-settings')).toBeVisible();
  await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  await clickAt(page, 2000, 0);
  await expect(box.getByTestId('ib-view-scale')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(box.getByTestId('ib-view-scale')).toBeVisible();
});

test(`${T}: skupiny se otevírají a zavírají, Kontrola je řádek ve skupině`, async ({ page }) => {
  await openPlan(page);
  await page.getByTestId('ib-group-kontr-head').click();
  await expect(page.getByTestId('ib-group-kontr')).toHaveClass(/open/);
  await page.getByTestId('check-run').click();
  await expect(page.getByTestId('check-count')).toBeVisible();
  await page.getByTestId('ib-group-pohled-head').click();
  await expect(page.getByTestId('ib-group-pohled')).not.toHaveClass(/open/);
});

test(`${T}: výkres – formát a okraje v info boxu, žádný pruh vlastností v okně`, async ({ page }) => {
  await openSheet(page);
  await expect(page.getByTestId('sheet-props')).toHaveCount(0);
  await expect(page.getByTestId('sheet-select')).toHaveCount(0);
  const box = page.getByTestId('infobox');
  await expect(box.getByTestId('sheet-format')).toBeVisible();
  await expect(box.getByTestId('ib-group-list-sum')).toContainText(/na (šířku|výšku)/);
  await expect(box.getByTestId('ib-group-okr')).toHaveClass(/open/);
  const top = box.getByTestId('sheet-frame-top');
  await top.fill('17');
  await top.press('Enter');
  const frameTop = () =>
    page.evaluate(() => Object.values(window.__bim!.model().sheets).some((sh) => sh.frame?.top === 17));
  await expect.poll(frameTop).toBe(true);
  await page.keyboard.press('Control+z');
  await expect.poll(frameTop).toBe(false);
});

test(`${T}: výkres – kresba z řádku Kresby na výkrese ukáže svoje vlastnosti`, async ({ page }) => {
  await openSheet(page);
  const box = page.getByTestId('infobox');
  await box.getByTestId('ib-group-kre-head').click();
  await box.getByTestId('sheet-drawing-row').first().click();
  await expect(box.getByTestId('sheet-props-drawing')).toBeVisible();
});

test(`${T}: Upravit razítko otevře editor razítka a info box ukáže jeho velikost`, async ({ page }) => {
  await openSheet(page);
  const box = page.getByTestId('infobox');
  await box.getByTestId('ib-group-raz-head').click();
  await box.getByTestId('sheet-title-block-edit').click();
  await expect(box.getByTestId('title-block-props')).toBeVisible();
  await expect(box.getByTestId('ib-group-raz-vel')).toHaveClass(/open/);
});

test(`${T}: editor razítka patří oknu – po přepnutí záložky a návratu je zavřený (jako před R5)`, async ({
  page,
}) => {
  await openSheet(page);
  const box = page.getByTestId('infobox');
  await box.getByTestId('ib-group-raz-head').click();
  await box.getByTestId('sheet-title-block-edit').click();
  await expect(box.getByTestId('title-block-props')).toBeVisible();
  await page.getByRole('tab', { name: /^1\.NP/ }).click();
  await expect(box.getByTestId('ib-view-scale')).toBeVisible();
  await page.getByRole('tab', { name: /S\.01/ }).click();
  await expect(box.getByTestId('sheet-format')).toBeVisible();
  await expect(box.getByTestId('title-block-props')).toHaveCount(0);
});

test(`${T}: mřížka je v nabídce úchopů F3 (z panelu nástroje zmizela)`, async ({ page }) => {
  await openPlan(page);
  // Při 1366 px F-klávesy ustoupí do nabídky Zobrazení ⋯ (BottomBar PRIORITY).
  await page.getByTestId('view-more').click();
  await page.getByTestId('view-more-menu').getByTestId('bar-osnap').click();
  const menu = page.getByTestId('bar-osnap-menu');
  await menu.getByTestId('opt-grid').click();
  await expect(menu.getByTestId('opt-grid')).toHaveAttribute('aria-checked', 'true');
  await menu.getByTestId('opt-grid-step').fill('250');
  await menu.getByTestId('opt-grid-step').press('Enter');
  await menu.getByTestId('opt-grid').click();
  await expect(menu.getByTestId('opt-grid-step')).toHaveCount(0);
  await menu.getByTestId('opt-grid').click();
  await expect(menu.getByTestId('opt-grid-step')).toHaveValue('250');
});

test(`${T}: v editoru skříně info box pohledu není (editory mají vlastní panel, R7)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=rozhrani-infobox&ukazka=editor-skrine');
  await page.waitForFunction(() => !!window.__bim);
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-more')).toBeVisible();
  await expect(page.getByTestId('ib-view-scale')).toHaveCount(0);
  await expect(page.locator('.infobox.ib5')).toHaveCount(0);
});

test(`${T}: „Kóty do“ jen v info boxu (Vrstvy a kóty), ne ve spodní liště`, async ({ page }) => {
  await openPlan(page);
  await page.getByTestId('infobox').getByTestId('ib-group-vrst-head').click();
  await expect(page.getByTestId('ib-annotation-group')).toBeVisible();
  await expect(page.getByTestId('annotation-group')).toHaveCount(0);
  await page.getByTestId('view-more').click();
  await expect(page.getByTestId('view-more-menu').getByTestId('annotation-group')).toHaveCount(0);
});

test(`${T}: info box má výchozí šířku podle makety (~280 px při 1366 px a Střední velikosti)`, async ({
  page,
}) => {
  await openPlan(page);
  const w = await page.getByTestId('infobox').evaluate((el) => el.getBoundingClientRect().width);
  expect(Math.abs(w - 280)).toBeLessThanOrEqual(4);
});
