// Prohlížečový test: rámeček uloženého pohledu (pokyn uživatele 2026-12-31; ukázka ?ukazka=ramecek-pohledu, přepínač
// ramecek-pohledu). Dvě okna vedle sebe, každé podle svého obsahu; štítek se nepřekryje s popiskem ani v úzkém okně.
import { expect, test, type Page } from './base.ts';

const T = 'pokyn uživatele 2026-12-31 / rámeček pohledu';

async function open(page: Page, width: number, flags = '&flags=ramecek-pohledu') {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`./?ukazka=ramecek-pohledu${flags}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
}

for (const width of [1100, 1700])
  test(`${T}: vpravo rámeček a štítek uvnitř okna, vlevo nic, klik vrátí pracovní okno (${width} px)`, async ({
    page,
  }) => {
    await open(page, width);
    const areas = page.locator('main.workspace');
    await expect(areas).toHaveCount(2);
    await expect(areas.nth(0).getByTestId('saved-frame')).toHaveCount(0);
    const right = areas.nth(1);
    const tag = right.getByTestId('saved-tag');
    await expect(tag).toContainText('Uložený pohled „Výkres 1.NP“');
    // Popisek okna zůstává; štítek je v něm a celý popisek leží v okně.
    await expect(right.locator('.view-label')).toContainText('1.NP');
    const [area, label, box] = await Promise.all(
      [right, right.locator('.view-label'), tag].map((l) => l.boundingBox()),
    );
    expect(label!.x + label!.width).toBeLessThanOrEqual(area!.x + area!.width);
    expect(box!.x + box!.width).toBeLessThanOrEqual(label!.x + label!.width + 1);
    // Název pohledu je celý čitelný.
    expect(await tag.locator('b').evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true);
    // Rámeček nebere místo kresbě a nechytá myš.
    const canvas = await right.locator('canvas').first().boundingBox();
    expect(canvas!.width).toBeCloseTo(area!.width, 0);
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.tagName,
      [area!.x + 2, area!.y + area!.height / 2],
    );
    expect(hit).toBe('CANVAS');

    await tag.click();
    await expect(page.getByTestId('saved-frame')).toHaveCount(0);
    await expect(areas).toHaveCount(2);
  });

test(`${T}: rámeček má i kopie řezu a 3D pohled z Pohledů, řez z Projektu a okno bez přepínače ne`, async ({
  page,
}) => {
  await open(page, 1500);
  await page.getByTestId('ct-views').click();
  await page.getByText('Řez A (2)', { exact: true }).first().click();
  await expect(page.getByTestId('saved-tag').first()).toContainText('Řez A (2)');
  await page.getByText('3D (2)', { exact: true }).first().click();
  await expect(page.locator('.workspace:has(.view-label-3d) [data-testid="saved-tag"]')).toBeVisible();
  await page.getByTestId('ct-project').click();
  await page.getByText('Řez A', { exact: true }).first().click();
  await expect(page.locator('.view-label', { hasText: 'Řez A' }).getByTestId('saved-tag')).toHaveCount(0);

  await open(page, 1500, '');
  await expect(page.locator('main.workspace')).toHaveCount(2);
  await expect(page.getByTestId('saved-frame')).toHaveCount(0);
});

test(`${T}: štítek pohledu a štítek dočasného skrytí se v úzkém okně nepřekryjí, Zobrazit vše jde kliknout`, async ({
  page,
}) => {
  await open(page, 1100);
  const right = page.locator('main.workspace').nth(1);
  const area = (await right.boundingBox())!;
  await page.mouse.click(area.x + area.width / 2, area.y + area.height - 30);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Alt+h');
  const reset = right.getByTestId('temp-reset');
  await expect(reset).toBeVisible();
  await expect(right.getByTestId('saved-frame')).toBeHidden();
  const temp = (await right.locator('.temp-frame-label').boundingBox())!;
  const label = (await right.locator('.view-label').boundingBox())!;
  expect(label.y).toBeGreaterThanOrEqual(temp.y + temp.height);
  await reset.click();
  await expect(right.getByTestId('saved-frame')).toBeVisible();
});
