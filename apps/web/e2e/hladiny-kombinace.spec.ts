// Kombinace vrstev nezávislé na stylu (etapa H1b, pokyn uživatele 13. 12., ?flags=h1b): pod stromem Vrstev
// výběr uložených kombinací, Uložit jako… / Přejmenovat / Přepsat / Smazat; styl v horní liště se nemění.
import { expect, test, type Page } from './base.ts';

const P = 'navrh-hladiny-kategorie H1b / pokyn uživatele 13. 12.';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=h1b&ukazka=hladiny-sede');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-layers').click();
}

const state = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const v = Object.values(m.views)[0]!;
    const combos = Object.values(m.display.layerCombinations);
    return {
      styles: Object.keys(m.display.styles).length,
      styleId: v.styleId,
      combo: combos.find((c) => c.id === v.layerCombinationId)?.name ?? null,
      names: combos.map((c) => c.name).sort(),
      local: Object.keys(v.local.layerStates ?? {}).length,
    };
  });

test(`${P}: výběr kombinace přepne vrstvy pohledu, styl zůstane`, async ({ page }) => {
  await open(page);
  const before = await state(page);
  const id = await page.evaluate(
    () =>
      Object.values(window.__bim!.model().display.layerCombinations).find((c) => c.name === 'Jen konstrukce')!
        .id,
  );
  await page.getByTestId('layer-combo-select').selectOption(id);
  const after = await state(page);
  expect(after.combo).toBe('Jen konstrukce');
  expect(after.styleId).toBe(before.styleId);
  expect(after.local).toBe(0);
  await expect(page.getByTestId('layer-Nábytek').getByTestId('layer-eye')).toHaveAttribute(
    'data-mode',
    'hidden',
  );
  // Prázdná volba = zpět na výchozí kombinaci stylu.
  await page.getByTestId('layer-combo-select').selectOption('');
  expect((await state(page)).combo).toBeNull();
});

test(`${P}: Uložit jako… založí kombinaci, ne styl; přejmenovat, přepsat a smazat`, async ({ page }) => {
  await open(page);
  const before = await state(page);
  await page.getByTestId('layer-combo-save-as').click();
  await page.getByTestId('layer-combo-name').fill('Moje kombinace');
  await page.getByTestId('layer-combo-ok').click();
  await expect(page.getByTestId('layer-combo-name')).toHaveCount(0);
  let st = await state(page);
  expect(st.styles).toBe(before.styles);
  expect(st.combo).toBe('Moje kombinace');
  expect(st.local).toBe(0);
  await page.getByTestId('layer-combo-rename').click();
  await page.getByTestId('layer-combo-name').fill('Přejmenovaná');
  await page.getByTestId('layer-combo-name').press('Enter');
  expect((await state(page)).combo).toBe('Přejmenovaná');
  // Místní úprava (modrá tečka) nad kombinací → Přepsat ji zapíše do kombinace.
  await page.getByTestId('layer-Desky').getByTestId('layer-eye').click();
  await page.getByTestId('layer-Desky').getByTestId('layer-mode-hidden').click();
  expect((await state(page)).local).toBe(1);
  await page.getByTestId('layer-combo-overwrite').click();
  st = await state(page);
  expect([st.combo, st.local]).toEqual(['Přejmenovaná', 0]);
  await page.getByTestId('layer-combo-delete').click();
  st = await state(page);
  expect(st.names).not.toContain('Přejmenovaná');
  expect(st.combo).toBeNull();
});

test(`${P}: kombinace hned pod stromem, strom má vlastní posuvník; Co je vidět je v Nastavení zobrazení`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('layers-expand-all').click();
  const box = (id: string) => page.getByTestId(id).boundingBox();
  const [tree, combos] = [await box('layer-tree'), await box('layer-combos')];
  expect(combos!.y).toBeGreaterThan(tree!.y);
  // Ovládání je vidět i při rozbaleném stromu (strom roluje uvnitř).
  await expect(page.getByTestId('layer-combo-select')).toBeInViewport();
  await expect(page.getByTestId('drawing-parts')).toHaveCount(0);
  await page.getByTestId('layer-combo-save-as').click();
  await page.getByTestId('layer-combo-name').press('Escape');
  await expect(page.getByTestId('layer-combo-name')).toHaveCount(0);
  await page.getByTestId('layers-display-settings').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
});
