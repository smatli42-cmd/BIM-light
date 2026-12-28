// Prohlížečové testy: povrch v editoru typů (pokyn uživatele 2026-12-12 „sjednotit povrchy“, Rozhodl Code
// 25–27): materiál bez povrchu nabídne „Vytvořit povrch“, „Upravit povrch“ vede do záložky Povrchy
// (barva, odstín, šrafa, formát); záložka Povrchy je přehled knihovny a panel Povrchy do ní vede. Vše příkazy
// appearance.* s jedním krokem Zpět.
import type { Appearance } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { typeKind, typeSection } from './helpers.ts';
import { openTile, openTypeEditor } from './panel-helpers.ts';

async function openApp(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
}

const looks = (page: Page) =>
  page.evaluate(() => window.__bim!.query('appearance.list', {}) as (Appearance & { usage: unknown })[]);

test('pokyn uživatele 2026-12-12 (Rozhodl Code 25, 27): nový materiál – Vytvořit povrch, šrafa a formát v záložce Povrchy, Zpět', async ({
  page,
}) => {
  await openApp(page);
  await openTypeEditor(page);
  const dialog = page.getByTestId('type-editor-dialog');
  await typeKind(page, 'materials');
  await dialog.getByTestId('window-type-new').click();
  await page.getByTestId('mat-tab-new').click();
  await typeSection(page, 'cut');
  await dialog.getByTestId('material-appearance-create').click();
  await dialog.getByTestId('material-look-edit').click();
  await expect(dialog.getByTestId('type-kind-appearances')).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByTestId('fp-sec-props-sum')).toContainText('1 materiál');
  await typeSection(page, 'col');
  await dialog.getByTestId('look-hatch').selectOption({ label: 'Dlažba 300 × 300' });
  await typeSection(page, 'fmt');
  await expect(dialog.getByTestId('look-width')).toHaveValue('300');
  await dialog.getByTestId('look-width').fill('450');
  await dialog.getByTestId('look-width').press('Tab');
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
  await openTile(page, 'appearances');
  await page.getByTestId('library-search').fill('dlažba 600');
  await page.getByTestId('appearance-povrch.dlazba-600-seda').click();
  await page.getByTestId('appearances-edit').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await expect(dialog.getByTestId('type-kind-appearances')).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByTestId('type-kind-coverings')).toHaveText('Úpravy povrchů');
  await expect(dialog.getByTestId('type-name')).toHaveValue(/Dlažba/);
  await expect(dialog.getByTestId('fp-sec-props-sum')).toContainText('materiál');
  await typeSection(page, 'fmt');
  await dialog.getByTestId('look-joint').fill('5');
  await dialog.getByTestId('look-joint').press('Tab');
  await expect
    .poll(async () => (await looks(page)).find((a) => a.id === 'povrch.dlazba-600-seda')?.format?.joint)
    .toBe(5);
});
