// Strom vrstev H1 (docs/navrh-hladiny-kategorie.md 4.5) a účel řezů (pokyn uživatele 2026-12-13): panel
// Vrstvy klikem – rozbalit, skrýt podkategorii (tečka pod ikonou rodiče, modrá tečka), hledat „řez“; Obsah › Řezy podle účelu.
import { expect, test, type Page } from './base.ts';
import { run } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

const P = 'navrh-hladiny-kategorie 4.5';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=hladiny');
  await page.waitForFunction(() => !!window.__bim);
});

const row = (page: Page, name: string) => page.getByTestId(`layer-${name}`);

/** Klik na ikonu stavu řádku (maketa-panel-hladin, pravidlo 1). */
const pick = (page: Page, name: string, mode: string) =>
  row(page, name).getByTestId(`layer-state-${mode}`).click();

test(`${P}: strom – rozbalit Anotace › Značky řezů, skrýt stavební řezy jen v pohledu, hledat „řez“`, async ({
  page,
}) => {
  await openSection(page, 'layers');
  await row(page, 'Anotace').getByTestId('layer-expand').click();
  await row(page, 'Značky řezů').getByTestId('layer-expand').click();
  // Ve Studii jsou vidět jen stavební řezy (2), řezy nábytku skryté stylem.
  await expect(row(page, 'Stavební řezy').getByTestId('layer-count')).toHaveText('2');
  await expect(row(page, 'Řezy nábytku')).toHaveAttribute('data-mode', 'hidden');
  await pick(page, 'Řezy nábytku', 'normal');
  await pick(page, 'Stavební řezy', 'hidden');
  await expect(row(page, 'Značky řezů').getByTestId('layer-state-hidden')).toHaveClass(/lc-mx/);
  await expect(row(page, 'Stavební řezy').getByTestId('layer-local')).toBeVisible();
  // Druhý klik na aktivní ikonu rodiče s tečkou (podkategorie jinak) ukáže vše.
  await pick(page, 'Značky řezů', 'normal');
  await expect(row(page, 'Stavební řezy')).toHaveAttribute('data-mode', 'normal');
  await page.getByTestId('layers-search').fill('řez');
  await expect(row(page, 'Řezy nábytku')).toBeVisible();
  await expect(row(page, 'Stěny a sloupy')).toHaveCount(0);
});

test(`pokyn uživatele 2026-12-13: Obsah › Řezy podle účelu, změna účelu přesune řez do jiné skupiny`, async ({
  page,
}) => {
  await openSection(page, 'contents');
  await page.getByTestId('ct-project').click();
  const item = page.getByTestId('open-section-Řez skříní S1');
  // Nadpis účelu nad řádkem.
  const head = () =>
    item.evaluate((el) => {
      let e = el.closest('.cl-row')?.previousElementSibling;
      while (e && !e.classList.contains('cl-subhead')) e = e.previousElementSibling;
      return e?.textContent;
    });
  expect(await head()).toBe('Nábytek');
  const id = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez skříní S1')!.id,
  );
  await run(page, 'section.setPurpose', { sectionIds: [id], purpose: 'building' });
  await expect.poll(head).toBe('Stavební');
});
