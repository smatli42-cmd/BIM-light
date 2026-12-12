// Prohlížečové testy okna typů úprav povrchů (prvky stavby 9, základy 6, 15, 21; Rozhodl Code 24–26):
// otevření z info boxu místnosti, nový typ obkladu, formát, vazba a natočení v sekci Povrch (vlastní kopie
// sdíleného povrchu), kazetový podhled výběrem povrchu, smazání používaného typu s náhradou; vše příkazy
// coveringType.* a appearance.* s jedním krokem Zpět.
import type { Model } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, room, selection } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
  await room(page);
  await page.keyboard.press('n');
  await clickAt(page, 2000, 1500);
  await page.keyboard.press('Escape');
  await clickAt(page, 2000, 1500);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
});

const types = async (page: Page) => Object.values(((await model(page)) as unknown as Model).coveringTypes);

/** Formát spárořezu typu podle jména (dotaz coveringType.list – povrch typu, Rozhodl Code 24). */
const tileOf = (page: Page, name: string) =>
  page.evaluate((n) => {
    const list = window.__bim!.query('coveringType.list', {}) as {
      name: string;
      tile: { width: number; bond?: string; rotation: number } | null;
    }[];
    return list.find((t) => t.name === n)?.tile ?? null;
  }, name);

test('rozhodnuti-prvky-stavby / 9 (Rozhodl Code 24, 26): okno typů z info boxu, nový obklad na půl pod 45° ve vlastní kopii povrchu, Zpět', async ({
  page,
}) => {
  await page.getByTestId('covering-types-open').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await expect(dialog.getByTestId('type-kind-coverings')).toHaveAttribute('aria-selected', 'true');
  await dialog.getByTestId('covering-type-new').selectOption('tiling');
  const editor = dialog.getByTestId('covering-type-editor');
  await expect(editor.getByTestId('field-name')).toHaveValue('Nový typ – obklad');
  await editor.getByTestId('field-name').fill('Obklad metro');
  await editor.getByTestId('field-name').press('Tab');
  // Výchozí povrch obkladu sdílí i materiál knihovny → vlastní kopie, ať se změna nepropíše jinam.
  const look = editor.getByTestId('covering-type-look');
  await expect(look.getByTestId('appearance-usage')).toContainText('Používá:');
  await look.getByTestId('appearance-own').click();
  await expect(look.getByTestId('appearance-usage')).toContainText('1 úprava');
  await expect(look.getByTestId('appearance-own')).toHaveCount(0);
  await look.getByTestId('appearance-width').fill('200');
  await look.getByTestId('appearance-width').press('Tab');
  await look.getByTestId('appearance-bond').selectOption('half');
  await look.getByTestId('appearance-angle').fill('45');
  await look.getByTestId('appearance-angle').press('Tab');
  await expect
    .poll(() => tileOf(page, 'Obklad metro'))
    .toMatchObject({ width: 200, bond: 'half', rotation: 45 });
  await expect(dialog.getByTestId('covering-type-summary')).toContainText('na půl, natočení 45°');
  // Sdílený povrch knihovního obkladu zůstal 300 mm.
  expect((await tileOf(page, 'Obklad 300×600 bílý'))?.width).toBe(300);
  await dialog.getByTestId('type-editor-close').click();
  await page.getByTestId('undo').click();
  await expect.poll(async () => (await tileOf(page, 'Obklad metro'))?.rotation ?? 0).toBe(0);
});

test('rozhodnuti-prvky-stavby / 9: kazetový podhled z knihovny a smazání používaného typu s náhradou', async ({
  page,
}) => {
  await page.getByTestId('covering-ceiling').selectOption({ label: 'Podhled SDK' });
  await page.getByTestId('covering-types-open').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('covering-type-row').filter({ hasText: 'Podhled SDK' }).click();
  const editor = dialog.getByTestId('covering-type-editor');
  await expect(editor.getByTestId('covering-type-usage')).toContainText('Používá 1 místností');
  // Kazetový podhled = povrch se šrafou z dílců (Rozhodl Code 24).
  await editor.getByTestId('field-appearanceId-open').click();
  await editor.getByTestId('field-appearanceId-search').fill('kazety');
  await editor.getByTestId('appearance-povrch.kazety-600').click();
  await expect.poll(async () => (await tileOf(page, 'Podhled SDK'))?.width).toBe(600);
  await expect(editor.getByTestId('appearance-width')).toBeVisible();
  await editor.getByTestId('covering-type-replacement').selectOption({ label: 'Podhled kazetový 600×600' });
  await editor.getByTestId('covering-type-delete').click();
  await expect.poll(async () => (await types(page)).some((t) => t.name === 'Podhled SDK')).toBe(false);
  const ceiling = Object.values(((await model(page)) as unknown as Model).rooms)[0]!.coverings?.ceiling;
  expect(ceiling).toBe('cov-ceiling-grid-600');
  // Kazety se počítají jako dlaždice (info box místnosti › Spárořez).
  await dialog.getByTestId('type-editor-close').click();
  await expect(page.getByTestId('covering-tiles')).toContainText('Podhled kazetový 600×600');
});

test('rozhodnuti-prvky-stavby / 9: Navázat spáry přes roh v info boxu – jeden klíč počátku, Zpět vrátí', async ({
  page,
}) => {
  await page.getByTestId('covering-zones-type-0').selectOption({ label: 'Obklad 300×600 bílý' });
  const keys = async () => {
    const t = (await page.evaluate(() => window.__bim!.query('covering.tiles', {}))) as {
      surfaces: { place: string; originKey: string }[];
    }[];
    return new Set(t[0]!.surfaces.filter((x) => x.place === 'wall').map((x) => x.originKey)).size;
  };
  await expect.poll(keys).toBe(4);
  await page.getByTestId('tiles-wrap').check();
  await expect.poll(keys).toBe(1);
  await page.getByTestId('undo').click();
  await expect.poll(keys).toBe(4);
  await expect(page.getByTestId('tiles-wrap')).not.toBeChecked();
});
