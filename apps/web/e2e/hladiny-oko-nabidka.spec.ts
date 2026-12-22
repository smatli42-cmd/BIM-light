// Oprava 22. 12.: nabídka stavů u oka vrstvy byla po revizi R1 prázdná (řádky úzké jako ikona, bez textu)
// a uříznutá posuvným seznamem. Všechny tři volby musí být celé vidět a jít kliknout, seznam bez
// vodorovného posuvníku – nahoře i dole, v nízkém okně i při největší velikosti rozhraní.
import { expect, test, type Page } from './base.ts';
import { uiSize } from './rozhrani-helpers.ts';

const P = 'fronta / nabídka oka vrstvy';
const MODES = ['normal', 'halftone', 'hidden'] as const;

async function open(page: Page, width: number, height: number, size: string) {
  await page.setViewportSize({ width, height });
  await page.goto('./?ukazka=hladiny-sede');
  await page.waitForFunction(() => !!window.__bim);
  await uiSize(page, size);
  await page.getByTestId('tab-layers').click();
}

/** Volby, které nejsou celé vidět: uříznutý text nebo roh řádku mimo okno či schovaný pod něčím jiným. */
const hiddenItems = (page: Page) =>
  page.getByTestId('layer-mode-menu').evaluate((menu) =>
    [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
      .filter((item) => {
        const text = item.querySelector<HTMLElement>('.menu-text')!;
        const r = item.getBoundingClientRect();
        const covered = [
          [r.left + 4, r.top + 4],
          [r.right - 4, r.bottom - 4],
        ].some(([x, y]) => !item.contains(document.elementFromPoint(x!, y!)));
        return covered || text.clientWidth === 0 || text.scrollWidth > text.clientWidth;
      })
      .map((item) => item.dataset['testid']),
  );

const sideScroll = (page: Page) =>
  page.locator('.layer-scroll').evaluate((el) => el.scrollWidth - el.clientWidth);

/** U prvního a posledního oka stromu (po odrolování na konec) projde všechny tři volby. */
async function checkEnds(page: Page) {
  const tree = page.getByTestId('layer-tree');
  const rows = tree.locator('li');
  for (const row of [rows.first(), rows.last()]) {
    const eye = row.getByTestId('layer-eye');
    for (const mode of MODES) {
      await eye.click();
      await expect(page.getByTestId('layer-mode-menu')).toBeVisible();
      await expect.poll(() => hiddenItems(page)).toEqual([]);
      expect(await sideScroll(page)).toBeLessThanOrEqual(0);
      await page.getByTestId(`layer-mode-${mode}`).click();
      await expect(eye).toHaveAttribute('data-mode', mode);
    }
  }
}

for (const [width, height, size] of [
  [1700, 1000, 'medium'],
  [1024, 600, 'medium'],
  [1366, 768, 'xlarge'],
] as const) {
  test(`${P}: tři volby celé vidět a klikací (${width}×${height}, ${size})`, async ({ page }) => {
    await open(page, width, height, size);
    await checkEnds(page);
    await page.getByTestId('layers-expand-all').click();
    expect(await sideScroll(page)).toBeLessThanOrEqual(0);
  });
}
