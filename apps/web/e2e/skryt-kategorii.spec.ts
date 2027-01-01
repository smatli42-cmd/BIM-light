// Skrýt kategorii myší (navrh-hladiny-kategorie 4.7, H3): levý klik na Skrýt kategorii ▾ u výběru, v pohledu
// i v sadě, seznam skrytých kategorií s Odkrýt v info boxu, v nabídce Sada ▾ i v liště 3D.
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

const R = 'navrh-hladiny-kategorie 4.7 (H3)';

async function start(page: Page, width = 1700) {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto('./?ukazka=skryt-kategorii');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
}

/** Vybere prostřední trám klikem do kresby (osa y = 3000, mezi příčkami). */
async function pickBeam(page: Page) {
  await clickAt(page, 4200, 3000);
  expect((await selection(page)).beams).toHaveLength(1);
  await page.getByText('Výběr a zobrazení').click();
  await expect(page.getByTestId('hide-category')).toBeVisible();
}

/** Otevře nabídku a změří ji: uříznuté názvy a řádky, které přečnívají z okna nabídky do strany. */
async function cutLabels(page: Page) {
  await page.getByTestId('hide-category').click();
  return page.getByTestId('hide-view-type').evaluate((item) => {
    const menu = item.closest('.dropdown-menu')!;
    const texts = [...menu.querySelectorAll<HTMLElement>('.menu-text')];
    const cut = texts.filter((t) => t.scrollWidth > t.clientWidth || t.scrollHeight > t.clientHeight + 1);
    // Nabídka širší než panel by ho posunula do strany.
    let shifted = false;
    for (let el = menu.parentElement; el; el = el.parentElement) shifted ||= el.scrollLeft > 0;
    return {
      rows: texts.length,
      cut: cut.map((t) => t.textContent),
      wide: menu.scrollWidth > menu.clientWidth,
      shifted,
    };
  });
}

const openView = (page: Page, name: string) =>
  page.locator(`[data-testid="saved-view"][data-name="${name}"]`).click();
const list = (page: Page) => page.getByTestId('hidden-categories');

test(`${R}: kategorie v pohledu – skrýt levým klikem, vidět v seznamu, Odkrýt, Zpět`, async ({ page }) => {
  await start(page);
  await pickBeam(page);
  await page.getByTestId('hide-category').click();
  await page.getByTestId('hide-view-leaf').click();
  await expect(list(page)).toContainText('Krov');
  await page.getByTestId('ct-views').click();
  await openView(page, 'Druhý pohled ve Studii');
  await expect(list(page)).not.toContainText('Krov');
  await page.keyboard.press('Control+z');
  await openView(page, 'Krov skrytý jen tady');
  await list(page).locator('summary').click();
  await expect(list(page)).toContainText('Krov – v pohledu');
  await page.getByTestId('category-unhide-Krov').click();
  await expect(list(page)).not.toContainText('Krov');
});

test(`${R}: kategorie v celé sadě – i v jiném pohledu a ve 3D, v Projektu ne; vrátí ji i Sada ▾`, async ({
  page,
}) => {
  await start(page);
  await pickBeam(page);
  await page.getByTestId('hide-category').click();
  await page.getByTestId('hide-set-leaf').click();
  await page.getByTestId('ct-views').click();
  await openView(page, 'Pohled v Projektu');
  await expect(list(page)).toHaveCount(0);
  await openView(page, 'Druhý pohled ve Studii');
  await expect(list(page)).toContainText('Skryté kategorie (2)');
  await page.getByTestId('set-open').click();
  await page.getByTestId('set-categories').click();
  await page.getByTestId('set-category-unhide-Krov').click();
  await expect(list(page)).toContainText('Skryté kategorie (1): Předměty');
});

for (const width of [1024, 1600])
  test(`${R}: názvy v nabídce jsou celé i v okně ${width} px – trám i příčka`, async ({ page }) => {
    await start(page, width);
    await pickBeam(page);
    expect(await cutLabels(page)).toEqual({ rows: 6, cut: [], wide: false, shifted: false });
    await expect(page.getByTestId('hide-view-type')).toHaveText(/C24$/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await clickAt(page, 3000, 1000);
    expect(await cutLabels(page)).toEqual({ rows: 8, cut: [], wide: false, shifted: false });
  });
