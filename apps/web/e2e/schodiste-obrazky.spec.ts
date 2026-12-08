// Prohlížečové testy obrázků voleb v Editoru typů (požadavek uživatele 2026-12-09, Archicad – náhled u voleb):
// sekce typu schodiště a zábradlí ukazuje obrázek volby pod myší, zvýrazněnou barvou motivu, s větou, co volba
// dělá; po změně hodnoty se obrázek překreslí. Scéna ?ukazka=schodiste-obrazky-typu (data vymyšlená).
import { expect, test, type Page } from './base.ts';

async function openStairTypes(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-obrazky-typu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-stairs').click();
  await expect(page.getByTestId('stair-type-editor')).toBeVisible();
}

const picture = (page: Page, section: string) => page.getByTestId(section).getByTestId('type-picture');

test('požadavek uživatele 2026-12-09: Editor typů › Schodiště – obrázek volby pod myší, zakončení v řezu se mění s hodnotou', async ({
  page,
}) => {
  await openStairTypes(page);
  const editor = page.getByTestId('stair-type-editor');
  // Každá sekce typu má obrázek kreslený jádrem (SVG se zvýrazněním) a větu, co volba dělá.
  await expect(editor.getByTestId('type-picture').first()).toBeVisible();
  expect(await editor.getByTestId('type-picture').count()).toBeGreaterThanOrEqual(5);
  await expect(picture(page, 'stair-plan')).toContainText('půdorysu');
  // Najetí na Zakončení dole › Tvar u tělesa = řez u nástupu se zvýrazněným tělesem.
  const body = page.getByTestId('stair-part-body');
  const shape = body.getByTestId('stair-part-body-foot').getByTestId('field-shape');
  await shape.hover();
  await expect(picture(page, 'stair-part-body')).toHaveAttribute('data-pic-key', 'part:body:foot.shape');
  await expect(picture(page, 'stair-part-body')).toContainText('Dole u nástupu');
  await expect(picture(page, 'stair-part-body').locator('[data-highlight]')).toHaveCount(1);
  const before = await picture(page, 'stair-part-body').locator('svg').innerHTML();
  await shape.selectOption('notch');
  await expect.poll(async () => picture(page, 'stair-part-body').locator('svg').innerHTML()).not.toBe(before);
  // Zvýraznění barvou motivu (currentColor = barva zvýraznění), ne pevnou barvou v kresbě.
  const color = await picture(page, 'stair-part-body').evaluate((el) => getComputedStyle(el).color);
  expect(color).not.toBe('rgb(0, 0, 0)');
});

test('požadavek uživatele 2026-12-09: Editor typů › Zábradlí – obrázek kotvení sloupku a výplně', async ({
  page,
}) => {
  await openStairTypes(page);
  await page.getByTestId('type-kind-railings').click();
  const editor = page.getByTestId('railing-type-editor');
  await expect(editor).toBeVisible();
  await editor.getByTestId('railing-type-mount').hover();
  const pic = editor.locator('[data-pic-key="posts.mount"]');
  await expect(pic).toContainText('Kotvení sloupku');
  await expect(pic.locator('[data-highlight]')).toHaveCount(1);
  await editor.getByTestId('railing-type-infill').hover();
  await expect(editor.locator('[data-pic-key="infill.kind"]')).toContainText('Výplň');
});
