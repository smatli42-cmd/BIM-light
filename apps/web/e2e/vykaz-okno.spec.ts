// Okno výkazu na malé obrazovce (nález 2026-12-28): výkaz se otevře se zavřeným nastavením, ať je vidět celá tabulka,
// a název v záhlaví drží na jednom řádku, zkrácený třemi tečkami a celý v bublině. Vymyšlená data.
import { expect, test, type Page } from './base.ts';
import { px } from './helpers.ts';

const N = 'nález 2026-12-28 / okno výkazu';
const LONG =
  'Výpis podhledů a zařízení v podhledech pro rozpočet, pro výrobce a pro stavbu včetně napojení na stěny';

async function start(page: Page, query: string, width: number) {
  await page.setViewportSize({ width, height: 768 });
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

/** Obsah › Projekt; na malém okně je panel po startu zavřený a otevřením pohledu se zase zavře. */
async function openContents(page: Page) {
  // Obsah se po otevření výkazu zavírá až za 400 ms (CLOSE_DELAY_MS), dřív by se zavřel pod rukou.
  await page.waitForTimeout(500);
  const project = page.getByTestId('ct-project');
  if (!(await project.isVisible())) await page.getByTestId('tab-contents').click();
  await project.click();
}

async function openList(page: Page, name: string) {
  await openContents(page);
  await page.getByTestId(`open-schedule-${name}`).click();
  await expect(page.getByTestId('schedule-dialog')).toBeVisible();
}

/** Záhlaví: název na jednom řádku, celý v bublině, nic se nepřekrývá a tlačítka jsou v okně. */
async function headIsTidy(page: Page, name: string) {
  const title = page.getByTestId('schedule-title');
  await expect(title).toHaveText(name);
  await expect(title).toHaveAttribute('title', name);
  const r = await title.evaluate((e) => {
    const head = e.closest('.window-head')!;
    const box = head.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(e);
    const kids = [...head.children].map((c) => c.getBoundingClientRect()).filter((b) => b.width > 0);
    return {
      lines: new Set([...range.getClientRects()].map((b) => Math.round(b.top))).size,
      width: e.getBoundingClientRect().width,
      dots: getComputedStyle(e).textOverflow,
      overlaps: kids.some((b, i) => i > 0 && b.left < (kids[i - 1]?.right ?? 0) - 1),
      out: kids.some((b) => b.right > box.right + 1 || b.bottom > box.bottom + 1 || b.top < box.top - 1),
    };
  });
  expect(r).toMatchObject({ lines: 1, dots: 'ellipsis', overlaps: false, out: false });
  expect(r.width).toBeGreaterThan(60);
  for (const id of ['to-sheet', 'csv', 'delete', 'settings-toggle'])
    await expect(page.getByTestId(`schedule-${id}`)).toBeVisible();
}

for (const [width, narrow] of [
  [1117, true],
  [1366, true],
  [1920, false],
] as const)
  test(`${N}: výpis oken – nastavení zavřené, název na řádku (${width} px)`, async ({ page }) => {
    await start(page, 'ukazka=vypis-oken', width);
    await openList(page, 'Výpis dveří');
    await expect(page.getByTestId('schedule-settings')).toHaveCount(0);
    await headIsTidy(page, 'Výpis dveří');
    await page.evaluate((name) => {
      window.__bim!.run('schedule.update', { scheduleId: 'schedule-doors', name });
    }, LONG);
    await headIsTidy(page, LONG);
    const cut = await page.getByTestId('schedule-title').evaluate((e) => e.scrollWidth > e.clientWidth);
    if (narrow) expect(cut).toBe(true);
    // Ozubené kolo nastavení otevře a zavře.
    await page.getByTestId('schedule-settings-toggle').click();
    await expect(page.getByTestId('schedule-settings')).toBeVisible();
    await headIsTidy(page, LONG);
    await page.getByTestId('schedule-settings-toggle').click();
    await expect(page.getByTestId('schedule-settings')).toHaveCount(0);
  });

test(`${N}: výpis podhledů – na 1366 × 768 nastavení nezakrývá sloupce`, async ({ page }) => {
  await start(page, 'ukazka=podhledy-zarizeni', 1366);
  await page.getByTestId('pal-ceiling').click();
  const p = await px(page, 5000, 1500);
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('ceiling-tab-set').click();
  await page.getByTestId('ceiling-open-budget').click();
  await headIsTidy(page, 'Výpis podhledů pro rozpočet');
  await expect(page.getByTestId('schedule-settings')).toHaveCount(0);
  // Tabulka má celou šířku okna a poslední sloupec je vidět nebo se k němu dá dojet, nic ho nezakrývá.
  const last = page.getByTestId('schedule-table').locator('th').last();
  await expect(last).toContainText('Počet');
  await last.scrollIntoViewIfNeeded();
  const free = await last.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const main = e.closest('main')!.getBoundingClientRect();
    const box = e.closest('.schedule-scroll')!.getBoundingClientRect();
    const top = document.elementFromPoint(r.right - 6, r.top + r.height / 2);
    return { seen: !!top && (e.contains(top) || e === top), full: box.width > main.width - 40 };
  });
  expect(free).toEqual({ seen: true, full: true });
});

test(`${N}: nově založený výkaz má nastavení otevřené, po návratu k jinému se zavře`, async ({ page }) => {
  await start(page, 'ukazka=vypis-oken', 1366);
  await openContents(page);
  await page.getByTestId('schedule-new').click();
  await page.getByTestId('cl-schedule-wall-types').click();
  await expect(page.getByTestId('schedule-title')).toHaveText('Legenda skladeb stěn');
  await expect(page.getByTestId('schedule-settings')).toBeVisible();
  await openContents(page);
  await page.getByTestId('open-schedule-Výpis oken').click();
  await expect(page.getByTestId('schedule-title')).toHaveText('Výpis oken');
  await expect(page.getByTestId('schedule-settings')).toHaveCount(0);
});

test('STAV-vykazy-filtry 3: „filtrováno“ v záhlaví nevytlačí název ani tlačítka', async ({ page }) => {
  await start(page, 'ukazka=filtry-vykazu', 1440);
  await openList(page, 'A Nábytek v kuchyni');
  for (const width of [1117, 1440, 1920]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(page.getByTestId('schedule-filtered')).toBeVisible();
    await headIsTidy(page, 'A Nábytek v kuchyni');
  }
});
