// Prohlížečové testy: povrch v editoru typů (pokyn uživatele 2026-12-12 „sjednotit povrchy“, Rozhodl Code
// 25–27): sekce Povrch u materiálu ukáže pole povrchu (barva, odstín, šrafa, formát), materiál bez povrchu
// nabídne „Vytvořit povrch“, záložka Povrchy je přehled knihovny a panel Povrchy do ní vede. Vše příkazy
// appearance.* s jedním krokem Zpět. Za přepínačem povrchove-srafy.
import type { Appearance } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';

async function openApp(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=povrchove-srafy');
  await page.waitForFunction(() => !!window.__bim);
}

const looks = (page: Page) =>
  page.evaluate(() => window.__bim!.query('appearance.list', {}) as (Appearance & { usage: unknown })[]);

test('pokyn uživatele 2026-12-12 (Rozhodl Code 25, 27): nový materiál – Vytvořit povrch, barva a šrafa povrchu v detailu materiálu, Zpět', async ({
  page,
}) => {
  await openApp(page);
  await page.getByTestId('tab-types').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('type-kind-materials').click();
  await dialog.getByTestId('mat-tab-new').click();
  const surface = dialog.getByTestId('material-surface-hatch');
  await surface.getByTestId('material-appearance-create').click();
  await expect(surface.getByTestId('appearance-editor')).toBeVisible();
  await expect(surface.getByTestId('appearance-usage')).toContainText('1 materiál');
  await surface.getByTestId('appearance-hatch').selectOption({ label: 'Dlažba 300 × 300' });
  await expect(surface.getByTestId('appearance-width')).toHaveValue('300');
  await surface.getByTestId('appearance-width').fill('450');
  await surface.getByTestId('appearance-width').press('Tab');
  const own = async () => (await looks(page)).find((a) => a.name.startsWith('Nový materiál'));
  await expect.poll(async () => (await own())?.format?.width).toBe(450);
  await page.keyboard.press('Escape');
  await page.getByTestId('undo').click();
  await expect.poll(async () => (await own())?.format?.width ?? 300).toBe(300);
});

test('pokyn uživatele 2026-12-12 (Rozhodl Code 25): panel Povrchy › Upravit v editoru typů otevře záložku Povrchy s vybraným povrchem', async ({
  page,
}) => {
  await openApp(page);
  await page.getByTestId('tab-appearances').click();
  await page.getByTestId('appearances-search').fill('dlažba 600');
  await page.getByTestId('appearance-povrch.dlazba-600-seda').click();
  await page.getByTestId('appearances-edit').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await expect(dialog.getByTestId('type-kind-appearances')).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByTestId('type-kind-coverings')).toHaveText('Úpravy povrchů');
  const editor = dialog.getByTestId('appearance-type-editor');
  await expect(editor.getByTestId('appearance-name')).toHaveValue(/Dlažba/);
  await expect(editor.getByTestId('appearance-usage')).toContainText('Používá:');
  await editor.getByTestId('appearance-joint').fill('5');
  await editor.getByTestId('appearance-joint').press('Tab');
  await expect
    .poll(async () => (await looks(page)).find((a) => a.id === 'povrch.dlazba-600-seda')?.format?.joint)
    .toBe(5);
});
