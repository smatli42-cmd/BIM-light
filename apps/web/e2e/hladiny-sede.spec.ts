// Stav vrstvy Normální / Šedá / Skrytá (etapa H1b, navrh-hladiny-kategorie, ?flags=h1b): levý klik na oko
// otevře nabídku tří stavů, výběr píše stejný příkaz jako AI (view.setLayerState › mode); bez přepínače staré oko.
import { expect, test, type Page } from './base.ts';

const P = 'navrh-hladiny-kategorie H1b';

const row = (page: Page, name: string) => page.getByTestId(`layer-${name}`);

async function open(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-layers').click();
}

const localMode = (page: Page, name: string) =>
  page.evaluate((n) => {
    const m = window.__bim!.model();
    const layer = Object.values(m.display.layers).find((l) => l.name === n)!;
    const st = Object.values(m.views)[0]!.local.layerStates?.[layer.id];
    return st ? (!st.visible ? 'hidden' : st.halftone ? 'halftone' : 'normal') : null;
  }, name);

/** Levý klik na oko otevře nabídku, druhý klik vybere stav (pokyn uživatele 13. 12.). */
async function pick(page: Page, name: string, mode: string) {
  await row(page, name).getByTestId('layer-eye').click();
  await row(page, name).getByTestId(`layer-mode-${mode}`).click();
  await expect(page.getByTestId('layer-mode-menu')).toHaveCount(0);
}

test(`${P}: oko otevře nabídku Normální / Šedá / Skrytá; tečka u rodiče se skrytou podkategorií`, async ({
  page,
}) => {
  await open(page, 'flags=h1b&ukazka=hladiny-sede');
  await expect(row(page, 'Desky').getByTestId('layer-eye')).toHaveAttribute('data-mode', 'halftone');
  const walls = row(page, 'Stěny a sloupy');
  // Sloupy skryté v ukázce → u oka rodiče tečka.
  await expect(walls.getByTestId('layer-mixed')).toBeVisible();
  await pick(page, 'Stěny a sloupy', 'halftone');
  await expect(walls.getByTestId('layer-eye')).toHaveAttribute('data-mode', 'halftone');
  expect(await localMode(page, 'Stěny a sloupy')).toBe('halftone');
  await pick(page, 'Stěny a sloupy', 'hidden');
  expect(await localMode(page, 'Stěny a sloupy')).toBe('hidden');
  await pick(page, 'Stěny a sloupy', 'normal');
  expect(await localMode(page, 'Stěny a sloupy')).toBe('normal');
});

test(`${P}: nabídka oka se zavře na Esc i klikem mimo, nic nezmění`, async ({ page }) => {
  await open(page, 'flags=h1b&ukazka=hladiny-sede');
  const eye = row(page, 'Desky').getByTestId('layer-eye');
  await eye.click();
  await expect(page.getByTestId('layer-mode-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('layer-mode-menu')).toHaveCount(0);
  await eye.click();
  await page.getByTestId('layers-search').click();
  await expect(page.getByTestId('layer-mode-menu')).toHaveCount(0);
  await expect(eye).toHaveAttribute('data-mode', 'halftone');
});

test(`${P}: bez ?flags=h1b zůstává v panelu staré oko a Uložit jako styl`, async ({ page }) => {
  await open(page, 'ukazka=hladiny-sede');
  await expect(row(page, 'Desky').getByTestId('layer-eye')).toBeVisible();
  await expect(page.getByTestId('layer-mode-menu')).toHaveCount(0);
  await expect(page.getByTestId('layer-combos')).toHaveCount(0);
  await expect(page.getByTestId('save-style')).toBeVisible();
});
