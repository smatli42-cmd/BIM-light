// Šrafy jako vrstva a skupina Nastavení zobrazení (etapa H1c, pokyn uživatele 13. 12., přepínač ?flags=srafy):
// kořen Šrafy › Šrafy řezu / Povrchové šrafy ve stromu (stav levým klikem na oko) a skupina Šrafy v okně
// Nastavení zobrazení – obojí píše stejné příkazy jako AI (view.setLayerState, display.setItems).
import { expect, test, type Page } from './base.ts';

const P = 'navrh-hladiny-kategorie H1c / pokyn uživatele 13. 12.';
const row = (page: Page, name: string) => page.getByTestId(`layer-${name}`);

async function open(page: Page, query: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-layers').click();
}

/** Uložená místní úprava vrstvy v prvním pohledu (normal / halftone / hidden), nebo null. */
const localMode = (page: Page, key: string) =>
  page.evaluate((k) => {
    const m = window.__bim!.model();
    const layer = Object.values(m.display.layers).find((l) => l.key === k)!;
    const st = Object.values(m.views)[0]!.local.layerStates?.[layer.id];
    return st ? (!st.visible ? 'hidden' : st.halftone ? 'halftone' : 'normal') : null;
  }, key);

test(`${P}: strom má Šrafy › Šrafy řezu / Povrchové šrafy; stav jako u ostatních vrstev, bez zámku`, async ({
  page,
}) => {
  await open(page, 'flags=srafy&ukazka=srafy');
  await row(page, 'Šrafy').getByTestId('layer-expand').click();
  const surface = row(page, 'Povrchové šrafy');
  await expect(surface.getByTestId('layer-eye')).toHaveAttribute('data-mode', 'halftone');
  await expect(surface.getByTestId('layer-lock')).toHaveCount(0);
  await row(page, 'Šrafy řezu').getByTestId('layer-eye').click();
  await row(page, 'Šrafy řezu').getByTestId('layer-mode-hidden').click();
  expect(await localMode(page, 'hatches.cut')).toBe('hidden');
});

test(`${P}: bez přepínače strom Šrafy ani skupinu Šrafy neukazuje`, async ({ page }) => {
  await open(page, 'ukazka=srafy');
  await expect(row(page, 'Anotace')).toBeVisible();
  await expect(row(page, 'Šrafy')).toHaveCount(0);
  await page.getByTestId('layers-display-settings').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
  await expect(page.getByTestId('ds-group-Šrafy')).toHaveCount(0);
});

test(`${P}: Nastavení zobrazení › Šrafy – vypnutí šraf řezu ve stylu je display.setItems`, async ({
  page,
}) => {
  await open(page, 'flags=srafy&ukazka=srafy');
  await page.getByTestId('layers-display-settings').click();
  await page.getByTestId('ds-group-Šrafy').click();
  await expect(page.getByTestId('ds-row-hatch.surface')).toBeVisible();
  await expect(page.getByTestId('ds-row-hatch.finish')).toContainText('Úpravy povrchů');
  await expect(page.getByTestId('ds-row-slab.surfacePattern')).toContainText('Desky –');
  await page.getByTestId('ds-cell-hatch.cut-Projekt').click();
  await page.getByTestId('ds-visible').click();
  const visible = await page.evaluate(() => {
    const d = window.__bim!.model().display;
    const st = Object.values(d.styles).find((s) => s.name === 'Projekt')!;
    return st.items?.['hatch.cut']?.visible;
  });
  expect(visible).toBe(false);
});

test(`${P} / připomínka 13. 12.: na otevřené fasádě panel Vrstvy mění stav fasády, ne půdorysu`, async ({
  page,
}) => {
  await open(page, 'flags=srafy&ukazka=srafy');
  const name = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.kind === 'elevation')!.name,
  );
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-section-${name}`).click();
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', 'section');
  await row(page, 'Šrafy').getByTestId('layer-expand').click();
  await row(page, 'Povrchové šrafy').getByTestId('layer-eye').click();
  await row(page, 'Povrchové šrafy').getByTestId('layer-mode-hidden').click();
  const mode = await page.evaluate((n) => {
    const m = window.__bim!.model();
    const layer = Object.values(m.display.layers).find((l) => l.key === 'hatches.surface')!;
    const st = Object.values(m.sections).find((s) => s.name === n)!.local.layerStates?.[layer.id];
    return st?.visible;
  }, name);
  expect(mode).toBe(false);
});

test(`${P} / připomínka 13. 12.: výkres obkladu – Úpravy povrchů Skrytá je roomElevation.setLayerState`, async ({
  page,
}) => {
  await open(page, 'flags=srafy&ukazka=srafy');
  const name = await page.evaluate(() => Object.values(window.__bim!.model().roomElevations)[0]!.name);
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${name}`).click();
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', 'room-elevation');
  await row(page, 'Šrafy').getByTestId('layer-expand').click();
  await row(page, 'Úpravy povrchů').getByTestId('layer-eye').click();
  await row(page, 'Úpravy povrchů').getByTestId('layer-mode-hidden').click();
  const visible = await page.evaluate(() => {
    const m = window.__bim!.model();
    const layer = Object.values(m.display.layers).find((l) => l.key === 'hatches.finish')!;
    return Object.values(m.roomElevations)[0]!.local.layerStates?.[layer.id]?.visible;
  });
  expect(visible).toBe(false);
  await page.getByTestId('layers-display-settings').waitFor({ state: 'detached' });
});
