// Prohlížečové testy NZ6: kóty, popisky a elektro jako položky kresby (scéna ?ukazka=koty-styly – tentýž půdorys
// ve dvou stylech). Okno Nastavení zobrazení, „proč“, návrat k výchozímu a rychlá volba v pohledu.
import { expect, test, type Page } from './base.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ6';

interface Item {
  key: string;
  visible: boolean;
  modified: boolean;
  options: Record<string, { value: unknown }>;
}
const styleItem = (page: Page, style: string, key: string) =>
  page.evaluate(
    ([name, k]) => {
      const b = window.__bim!;
      const s = Object.values(b.model().display.styles).find((x) => x.name === name)!;
      return (b.query('display.items', { styleId: s.id }) as { items: Item[] }).items.find(
        (i) => i.key === k,
      )!;
    },
    [style, key] as const,
  );

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=koty-styly');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().dimensions ?? {}).length > 0);
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
}

test.describe(`${N}: kóty, popisky a elektro v okně Nastavení zobrazení`, () => {
  test(`${N}: zakončení kóty ve stylu – volba, proč, Obnovit výchozí a Ctrl+Z`, async ({ page }) => {
    await open(page);
    await page.getByTestId('ds-group-Kóty').click();
    await page.getByTestId('ds-cell-dimension.marker-Projekt').click();
    const shape = page.getByTestId('ds-option-shape');
    await expect(shape).toHaveValue('');
    await shape.selectOption('arrow');
    expect(await styleItem(page, 'Projekt', 'dimension.marker')).toMatchObject({
      modified: true,
      options: { shape: { value: 'arrow' } },
    });
    await expect(page.getByTestId('ds-why')).toContainText('Projekt');
    await page.getByTestId('ds-reset-cell').click();
    await expect(shape).toHaveValue('');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    expect((await styleItem(page, 'Projekt', 'dimension.marker')).options['shape']!.value).toBe('arrow');
  });

  test(`${N}: označení okruhu skryté v jednom stylu, ve druhém ne; náhled skupiny je vidět`, async ({
    page,
  }) => {
    await open(page);
    await page.getByTestId('ds-group-Elektro').click();
    await page.getByTestId('ds-cell-electro.mark-Studie').click();
    await page.getByTestId('ds-visible').uncheck();
    expect((await styleItem(page, 'Studie', 'electro.mark')).visible).toBe(false);
    expect((await styleItem(page, 'Elektro', 'electro.mark')).visible).toBe(true);
    await page.getByTestId('ds-group-Kóty').click();
    await expect(page.getByTestId('ds-preview-Projekt')).toBeVisible();
  });

  test(`${N}: písmo výkresu nejde skrýt a údaje razítka jdou přidat jen v tomto pohledu`, async ({
    page,
  }) => {
    await open(page);
    await page.getByTestId('ds-group-Texty').click();
    await page.getByTestId('ds-cell-text.drawing-Projekt').click();
    await expect(page.getByTestId('ds-option-font')).toBeVisible();
    await expect(page.getByTestId('ds-visible')).toHaveCount(0);
    await page.getByTestId('ds-mode-view').click();
    await page.getByTestId('ds-group-Místnosti').click();
    await page.locator('[data-testid^="ds-cell-room.stamp-"]').click();
    const fields = () =>
      page.evaluate(() => {
        const b = window.__bim!;
        const r = b.query('display.items', { viewId: b.viewId() }) as { items: Item[] };
        return r.items.find((i) => i.key === 'room.stamp')!.options['fields']!.value;
      });
    expect(await fields()).toEqual(['number', 'name', 'area']);
    await page.getByTestId('ds-option-fields-on-number').uncheck();
    expect(await fields()).toEqual(['name', 'area']);
    await expect(page.getByTestId('ds-view-changed')).toBeVisible();
  });
});
