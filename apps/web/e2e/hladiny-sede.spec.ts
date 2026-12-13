// Stav vrstvy Normální / Šedá / Skrytá (etapa H1b, navrh-hladiny-kategorie, ?flags=h1b): přepínač o třech
// stavech v panelu Vrstvy píše stejný příkaz jako AI (view.setLayerState › mode); bez přepínače zůstává oko.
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

test(`${P}: tři stavy u řádku – Stěny a sloupy šedě, podkategorie ◐ u rodiče, zpět normální`, async ({
  page,
}) => {
  await open(page, 'flags=h1b&ukazka=hladiny-sede');
  await expect(row(page, 'Desky').getByTestId('layer-modes')).toHaveAttribute('data-mode', 'halftone');
  const walls = row(page, 'Stěny a sloupy');
  // Sloupy skryté v ukázce → rodič ukazuje ◐.
  await expect(walls.getByTestId('layer-mode-normal')).toHaveText('◐');
  await walls.getByTestId('layer-mode-halftone').click();
  await expect(walls.getByTestId('layer-modes')).toHaveAttribute('data-mode', 'halftone');
  expect(await localMode(page, 'Stěny a sloupy')).toBe('halftone');
  await walls.getByTestId('layer-mode-hidden').click();
  expect(await localMode(page, 'Stěny a sloupy')).toBe('hidden');
  await walls.getByTestId('layer-mode-normal').click();
  expect(await localMode(page, 'Stěny a sloupy')).toBe('normal');
});

test(`${P}: bez ?flags=h1b zůstává v panelu oko`, async ({ page }) => {
  await open(page, 'ukazka=hladiny-sede');
  await expect(row(page, 'Desky').getByTestId('layer-eye')).toBeVisible();
  await expect(page.getByTestId('layer-modes')).toHaveCount(0);
});
