// Prohlížečové testy obrázků voleb v Editoru typů (požadavek uživatele 2026-12-09, Archicad – náhled u voleb):
// velký náhled typu schodiště a zábradlí zvýrazní volbu pod myší a napíše, co dělá; po změně hodnoty se překreslí.
// Scéna ?ukazka=schodiste-obrazky-typu (data vymyšlená).
import { expect, test, type Page } from './base.ts';
import { openTypeEditor } from './panel-helpers.ts';

async function openStairTypes(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-obrazky-typu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await openTypeEditor(page);
  await page.getByTestId('type-kind-stairs').click();
  await expect(page.getByTestId('type-preview')).toBeVisible();
}

const open = async (page: Page, name: string) => {
  const head = page.getByTestId(`fp-sec-${name}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
};

test('požadavek uživatele 2026-12-09: Editor typů › Schodiště – náhled ukáže volbu pod myší, zakončení v řezu se mění s hodnotou', async ({
  page,
}) => {
  await openStairTypes(page);
  const stage = page.locator('.ts-stage');
  // Kresba v půdorysu = pohled Půdorys, zakončení dole = Řez se zvýrazněným dílem a větou, co volba dělá.
  await open(page, 'plan');
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 'pl');
  await open(page, 'ends');
  const notch = page.getByTestId('stair-end-body-foot-shape-notch');
  await notch.hover();
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 're');
  await expect(page.getByTestId('type-hint')).not.toBeEmpty();
  await expect(stage.locator('.hot').first()).toBeAttached();
  const before = await stage.locator('svg').first().innerHTML();
  await notch.click();
  await expect.poll(() => stage.locator('svg').first().innerHTML()).not.toBe(before);
});

test('požadavek uživatele 2026-12-09: Editor typů › Zábradlí – náhled zvýrazní kotvení sloupku a výplň pod myší', async ({
  page,
}) => {
  await openStairTypes(page);
  await page.getByTestId('type-kind-railings').click();
  await open(page, 'post');
  await page.getByTestId('railing-type-mount-top').hover();
  await expect(page.getByTestId('type-hint')).toContainText('Kotvení');
  await expect(page.locator('.ts-stage .hot[data-d~="anc"]').first()).toBeAttached();
  await open(page, 'fill');
  await page.getByTestId('railing-type-infill-bars').hover();
  await expect(page.getByTestId('type-hint')).toContainText('Výplň');
  await expect(page.locator('.ts-stage .hot[data-d~="fill"]').first()).toBeAttached();
});
