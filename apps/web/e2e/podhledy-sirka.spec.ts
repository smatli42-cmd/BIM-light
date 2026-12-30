// Panel podhledu při nejužší šířce: v žádném stavu se neposouvá do strany (nález z průchodu 29. 12. 2026).
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Page = import('@playwright/test').Page;

/** Šířka posunu do strany a prvky, které přetékají přes pravý kraj panelu. */
const wide = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector('.cm-in');
    if (!box) return ['panel chybí'];
    if (box.scrollWidth <= box.clientWidth) return [];
    const right = box.getBoundingClientRect().left + box.clientWidth;
    const out = [...box.querySelectorAll<HTMLElement>('*')].filter(
      (e) => e.getBoundingClientRect().right > right + 1,
    );
    const names = out.map((e) => e.dataset['testid'] ?? (e.className.toString() || e.tagName));
    return [`${box.scrollWidth} / ${box.clientWidth}`, ...names];
  });

const open = async (page: Page, sample: string) => {
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-ceiling').click();
};
const click = async (page: Page, x: number, y: number) => {
  const p = await px(page, x, y);
  await page.mouse.click(p.x, p.y);
};

/** Tlačítka panelu, jejichž testid začíná `prefix`; po každém kliknutí se zapíše, co přetéká. */
async function each(page: Page, found: string[], prefix: string, before = async () => {}) {
  const all = page.locator(`.cm-in button[data-testid^="${prefix}"]`);
  await before();
  for (let i = 0; i < (await all.count()); i++) {
    const id = await all.nth(i).getAttribute('data-testid');
    await all.nth(i).click();
    const w = await wide(page);
    if (w.length) found.push(`${id} (${i}): ${w.join(', ')}`);
    await before();
  }
}

test.beforeEach(({ page }) => page.setViewportSize({ width: 900, height: 768 }));

test('pravidla-interakce / panel podhledu: nový podhled se ani v nejužším panelu neposouvá do strany', async ({
  page,
}) => {
  const found: string[] = [];
  await open(page, 'podhledy-strop');
  await each(page, found, 'ceiling-preset-');
  await page.getByTestId('ceiling-preset-flat').click();
  await each(page, found, 'ceiling-place-');
  await page.getByTestId('ceiling-place-room').click();
  // Předloha uložená jen v prohlížeči: v jiném projektu ji nabídne dlouhé tlačítko.
  await click(page, 1000, 1000);
  await page.getByTestId('ceiling-tab-set').click();
  await page.getByTestId('ceiling-save-preset').click();
  await open(page, 'podhledy');
  await expect(page.getByTestId('ceiling-presets-to-project')).toBeVisible();
  await each(page, found, 'ceiling-preset-');
  expect(found).toEqual([]);
});

test('pravidla-interakce / panel podhledu: hotový podhled se ani v nejužším panelu neposouvá do strany', async ({
  page,
}) => {
  const found: string[] = [];
  const tab = (name: string) => async () => {
    const pages = [
      'ceiling-level-close',
      'ceiling-edge-close',
      'ceiling-fixture-close',
      'ceiling-words-back',
    ];
    for (const close of pages)
      if (await page.getByTestId(close).count()) await page.getByTestId(close).click();
    await page.getByTestId(`ceiling-tab-${name}`).click();
  };
  await open(page, 'podhledy-strop');
  await click(page, 1000, 1000);
  await each(page, found, 'ceiling-tab-');
  await each(page, found, 'ceiling-add-', tab('add'));
  await page.keyboard.press('Escape');
  await each(page, found, 'ceiling-level-', tab('set'));
  await each(page, found, 'ceiling-edge', tab('set'));
  await each(page, found, 'ceiling-wall-edge', tab('set'));
  await open(page, 'podhledy-zarizeni');
  await click(page, 5000, 1500);
  await each(page, found, 'ceiling-tab-');
  await click(page, 6950, 1700);
  await each(page, found, 'ceiling-fixture-row');
  await open(page, 'podhledy-kazety');
  await click(page, 3600, 1900);
  await each(page, found, 'ceiling-tab-');
  expect(found).toEqual([]);
});
