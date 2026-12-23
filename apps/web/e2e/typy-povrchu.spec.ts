// Prohlížečové testy okna typů úprav povrchů (prvky stavby 9, základy 6, 15, 21; Rozhodl Code 24–26):
// otevření z info boxu místnosti, nový typ obkladu, formát, vazba a natočení v sekci Povrch (vlastní kopie
// sdíleného povrchu), kazetový podhled výběrem povrchu, smazání používaného typu s náhradou; vše příkazy
// coveringType.* a appearance.* s jedním krokem Zpět.
import type { Model } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, room, selection, typeRow, typeSection } from './helpers.ts';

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
  await dialog.getByTestId('window-type-new').click();
  await page.getByTestId('type-template-tiling').click();
  await expect(dialog.getByTestId('type-name')).toHaveValue('Nový typ – obklad');
  await dialog.getByTestId('type-name').fill('Obklad metro');
  await dialog.getByTestId('type-name').press('Tab');
  // Výchozí povrch obkladu sdílí i materiál knihovny → vlastní kopie, ať se změna nepropíše jinam.
  await typeSection(page, 'look');
  await dialog.getByTestId('covering-look-own').click();
  await dialog.getByTestId('covering-look-edit').click();
  await expect(dialog.getByTestId('fp-sec-props-sum')).toContainText('1 úprava');
  await typeSection(page, 'fmt');
  await dialog.getByTestId('look-width').fill('200');
  await dialog.getByTestId('look-width').press('Tab');
  await dialog.getByTestId('look-bond-half').click();
  await dialog.getByTestId('look-angle').fill('45');
  await dialog.getByTestId('look-angle').press('Tab');
  await expect
    .poll(() => tileOf(page, 'Obklad metro'))
    .toMatchObject({ width: 200, bond: 'half', rotation: 45 });
  await expect(dialog.getByTestId('fp-sec-fmt-sum')).toContainText('půl vazby');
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
  await typeRow(page, 'Podhled SDK').click();
  await expect(dialog.getByTestId('type-use')).toContainText('1 místnost');
  // Kazetový podhled = povrch se šrafou z dílců (Rozhodl Code 24).
  await typeSection(page, 'look');
  await dialog.getByTestId('look-card').click();
  await page.getByTestId('look-search').fill('kazety');
  await page.getByTestId('appearance-povrch.kazety-600').click();
  await expect.poll(async () => (await tileOf(page, 'Podhled SDK'))?.width).toBe(600);
  await expect(dialog.getByTestId('covering-tile')).toContainText('600 × 600');
  await dialog.getByTestId('type-more').click();
  await page.getByTestId('type-replacement').selectOption({ label: 'Podhled kazetový 600×600' });
  await page.getByTestId('type-delete-replace').click();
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
