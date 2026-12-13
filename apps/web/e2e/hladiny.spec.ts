// Strom vrstev H1 (docs/navrh-hladiny-kategorie.md 4.5) a účel řezů (pokyn uživatele 2026-12-13): panel
// Vrstvy klikem – rozbalit, skrýt podkategorii (tečka u oka rodiče, modrá tečka), hledat „řez“; Obsah › Řezy podle účelu.
import { expect, test, type Page } from './base.ts';
import { run } from './helpers.ts';

const P = 'navrh-hladiny-kategorie 4.5';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=hladiny');
  await page.waitForFunction(() => !!window.__bim);
});

const row = (page: Page, name: string) => page.getByTestId(`layer-${name}`);

/** Oko otevře nabídku Normální / Šedá / Skrytá (H1b), druhý klik vybere stav. */
async function pick(page: Page, name: string, mode: string) {
  await row(page, name).getByTestId('layer-eye').click();
  await row(page, name).getByTestId(`layer-mode-${mode}`).click();
}

test(`${P}: strom – rozbalit Anotace › Značky řezů, skrýt stavební řezy jen v pohledu, hledat „řez“`, async ({
  page,
}) => {
  await page.getByTestId('tab-layers').click();
  await row(page, 'Anotace').getByTestId('layer-expand').click();
  await row(page, 'Značky řezů').getByTestId('layer-expand').click();
  // Ve Studii jsou vidět jen stavební řezy (2), řezy nábytku skryté stylem.
  await expect(row(page, 'Stavební řezy')).toContainText('(2)');
  await expect(row(page, 'Řezy nábytku').getByTestId('layer-eye')).toHaveAttribute('data-mode', 'hidden');
  await pick(page, 'Řezy nábytku', 'normal');
  await pick(page, 'Stavební řezy', 'hidden');
  await expect(row(page, 'Značky řezů').getByTestId('layer-mixed')).toBeVisible();
  await expect(row(page, 'Stavební řezy').getByTestId('layer-local')).toBeVisible();
  // Normální u rodiče s tečkou (podkategorie jinak) ukáže vše.
  await pick(page, 'Značky řezů', 'normal');
  await expect(row(page, 'Stavební řezy').getByTestId('layer-eye')).toHaveAttribute('data-mode', 'normal');
  await page.getByTestId('layers-search').fill('řez');
  await expect(row(page, 'Řezy nábytku')).toBeVisible();
  await expect(row(page, 'Stěny a sloupy')).toHaveCount(0);
});

test(`pokyn uživatele 2026-12-13: Obsah › Řezy podle účelu, změna účelu přesune řez do jiné skupiny`, async ({
  page,
}) => {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-project').click();
  const list = page.getByTestId('content-sections');
  await expect(list.getByTestId('section-group-furniture')).toBeVisible();
  const item = (purpose: string) => list.locator(`li[data-purpose=${purpose}]`);
  await expect(item('furniture').getByTestId('open-section-Řez skříní S1')).toBeVisible();
  const id = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez skříní S1')!.id,
  );
  await run(page, 'section.setPurpose', { sectionIds: [id], purpose: 'building' });
  await expect(item('building').getByTestId('open-section-Řez skříní S1')).toBeVisible();
});
