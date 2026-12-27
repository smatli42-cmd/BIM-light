// Prohlížečový test: seznamy Projekt a Pohledy podle schválené makety (docs/navrh-obsah.md, Projekt A a Pohledy A;
// přepínač obsah-seznam, scéna obsah-dlouhy). Jen levým klikem a klávesami jako uživatel.
import { expect, test, type Page } from './base.ts';

const T = 'navrh-obsah';
const LONG = './?flags=obsah-seznam&ukazka=obsah-dlouhy';

async function open(page: Page, content = 286) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript((w) => {
    if (!localStorage.getItem('bim-light.panels'))
      localStorage.setItem('bim-light.panels', JSON.stringify({ v: 1, data: { content: w } }));
  }, content);
  await page.goto(LONG);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
}
const row = (page: Page, full: string) =>
  page.locator('.cl-row', { has: page.locator(`[data-name="${full}"]`) }).first();
const more = (page: Page, full: string) => row(page, full).locator('.cl-more').click();
const viewNames = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().views).map((v) => v.name));

test(`${T} / 2.4: sbalení a dělení přežije znovunačtení, patička ukáže otevřený pohled`, async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('open-storey-1.NP')).toBeVisible();
  await page.getByTestId('cl-toggle-Podlaží').click();
  await expect(page.getByTestId('cl-here')).toHaveText('Půdorys 1.NP');
  await page.getByTestId('piece-group-N06 Knihovna s krbem').click();
  await page.locator('[data-name="N06 Knihovna s krbem – čelo"]').click();
  await page.getByTestId('ct-views').click();
  await page.getByTestId('cl-filter').click();
  await page.getByTestId('cl-by-sheet').click();
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('open-storey-1.NP')).toHaveCount(0);
  await page.getByTestId('ct-views').click();
  await expect(page.getByTestId('cl-toggle-Ještě není na výkresu')).toBeVisible();
  // Patička: skupina podlaží se kvůli otevřenému pohledu rozbalí v záložce Projekt.
  await page.getByTestId('cl-footer').click();
  await expect(page.getByTestId('open-storey-1.NP')).toBeInViewport();
});

for (const content of [211, 286, 394])
  test(`${T} / 2.8: název v Pohledech je celý bez teček a nic nepřetéká (panel ${content})`, async ({
    page,
  }) => {
    await open(page, content);
    await page.getByTestId('ct-views').click();
    await page.getByTestId('cl-toggle-Půdorysy pro stavbu').click();
    const cut = await page
      .locator('.cl-list')
      .evaluate((list) =>
        [list, ...list.querySelectorAll('.cl-name, .cl-meta, .cl-open')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
          .map((e) => e.className),
      );
    expect(cut).toEqual([]);
    const first = row(page, 'Půdorys 1.NP – kóty, skladby a výpis místností pro provedení');
    await expect(first).toContainText('1:50');
    await expect(first).toContainText('D.1.1.02');
    await expect(row(page, 'Půdorys 2.NP – podlahy, spáry a směr kladení dlažby a parket')).toContainText(
      'bez výkresu',
    );
    // Lišta je v jednom řádku a záložky se vejdou.
    const tops = await page
      .locator('.cl-bar > *:visible')
      .evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect().bottom));
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(2);
    const tabs = await page.locator('.cl .content-tabs').evaluate((e) => e.scrollWidth - e.clientWidth);
    expect(tabs).toBeLessThanOrEqual(0);
  });

test(`${T} / 2.6: ⋯ umístí pohled kusu na nový výkres, Zpět vrátí obojí; výkres jde otevřít z hlášky`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('piece-group-N03 Jídelní lavice').click();
  const before = await page.evaluate(() => Object.keys(window.__bim!.model().sheets).length);
  const sheets = () => page.evaluate(() => Object.keys(window.__bim!.model().sheets).length);
  await more(page, 'N03 Jídelní lavice – čelo');
  await page.getByTestId('cl-place').click();
  await page.getByTestId('cl-to-new').click();
  expect(await sheets()).toBe(before + 1);
  await page.getByRole('button', { name: 'Otevřít výkres' }).click();
  await expect(page.getByTestId('cl-footer')).not.toContainText('Půdorys 1.NP');
  await page.keyboard.press('Control+z');
  expect(await sheets()).toBe(before);
});

test(`${T} / 4: klávesy F2 a Delete na řádku, Nastavení pohledu a úpravy jsou v info boxu`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('ct-views').click();
  await page.getByTestId('cl-toggle-Elektro').click();
  const name = 'Půdorys 3.NP – zásuvky, světla a vypínače';
  await page.locator(`[data-name="${name}"]`).click();
  await expect(row(page, name).getByTestId('view-open-tag')).toBeVisible();
  await page.keyboard.press('F2');
  await page.getByTestId('cl-rename-input').fill('Elektro podkroví');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-name="Elektro podkroví"]')).toBeFocused();
  // Info box: název a složka, výčet úprav a zámek.
  await page.getByText('Nastavení pohledu', { exact: true }).click();
  await expect(page.getByTestId('vs-name')).toHaveValue('Elektro podkroví');
  await page.getByTestId('vs-folder').fill('Elektro – podkroví');
  await page.getByTestId('vs-folder').press('Enter');
  // Nová složka je sbalená a řekne, že je v ní otevřený pohled.
  const folder = page.getByTestId('cl-toggle-Elektro – podkroví');
  await expect(folder.getByTestId('cl-here')).toHaveText('Elektro podkroví');
  await folder.click();
  await page.getByText('Úpravy pohledu', { exact: true }).click();
  await page.getByTestId('view-lock').check();
  await expect(row(page, 'Elektro podkroví').getByTestId('view-locked')).toBeVisible();
  await page.locator('[data-name="Elektro podkroví"]').focus();
  await page.keyboard.press('Delete');
  expect(await viewNames(page)).not.toContain('Elektro podkroví');
  await page.keyboard.press('Control+z');
  expect(await viewNames(page)).toContain('Elektro podkroví');
});

test(`${T} / 1: + založí pohled z okna, prázdný půdorys i situaci; nový název jde hned přepsat`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('ct-views').click();
  await page.getByTestId('view-new').click();
  await page.getByTestId('view-new-from-window').click();
  await page.getByTestId('cl-rename-input').fill('Pro statika');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('view-row-open')).toContainText('Pro statika');
  const n = (await viewNames(page)).length;
  await page.getByTestId('view-new').click();
  await page.getByTestId('view-new-site').click();
  await expect.poll(async () => (await viewNames(page)).length).toBe(n + 1);
});

test(`${T}: bez přepínače zůstává dnešní seznam`, async ({ page }) => {
  await page.goto('./?ukazka=obsah-dlouhy&flags=');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  await expect(page.getByTestId('open-storey-1.NP')).toBeVisible();
  await expect(page.locator('.cl-panel')).toHaveCount(0);
});
