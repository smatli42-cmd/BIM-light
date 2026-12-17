// Prohlížečový test: revize rozhraní R7 A (?flags=rozhrani-editory) – panel editoru skříně var. A vlevo
// (skupiny s obrázky a souhrny, jedna otevřená), společný výběr přihrádky a záhlaví bez Hotovo; okno 1366 px.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';

const T = 'navrh-revize-rozhrani / R7 A';

async function openEditor(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=rozhrani-editory');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 1800, height: 2200, depth: 600 };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  await clickAt(page, 900, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-panel')).toBeVisible();
}

test(`${T}: panel skříně vlevo – skupiny se souhrny, jedna otevřená, nic nepřetéká při 1366 px`, async ({
  page,
}) => {
  await openEditor(page);
  const panel = page.getByTestId('cab-editor-props');
  const big = page.locator('.cab-editor-big');
  expect((await panel.boundingBox())!.x).toBeLessThan((await big.boundingBox())!.x);
  await expect(page.getByTestId('cp-sum-rozmery')).toHaveText('1800 × 2200 × 600');
  await expect(page.getByTestId('cp-group-rozmery')).toHaveClass(/open/);
  await page.getByTestId('cp-row-cela').click();
  await expect(page.getByTestId('cp-group-cela')).toHaveClass(/open/);
  await expect(page.getByTestId('cp-group-rozmery')).not.toHaveClass(/open/);
  const [scroll, client] = await panel.evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
  expect(scroll).toBeLessThanOrEqual(client + 1);
  await expect(page.getByTestId('cab-editor-done')).toHaveCount(0);
});

test(`${T}: dlaždice čela mění vybranou přihrádku; Zpět vrátí jedním krokem`, async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('cp-row-cela').click();
  const sum = page.getByTestId('cp-sum-cela');
  const before = await sum.textContent();
  await page.getByTestId('cp-front-none').click();
  await expect(page.getByTestId('cp-front-none')).toHaveAttribute('aria-pressed', 'true');
  await expect(sum).not.toHaveText(before ?? '');
  await page.getByTestId('undo').click();
  await expect(sum).toHaveText(before ?? '');
});

test(`${T}: s otevřeným editorem skříně nejsou Vlastnosti vidět, v půdorysu se vrátí`, async ({ page }) => {
  await openEditor(page);
  await expect(page.getByTestId('infobox')).toHaveCount(0);
  await expect(page.getByTestId('splitter-infobox')).toHaveCount(0);
  await expect(page.getByTestId('cp-title')).toBeVisible();
  // Levá strana patří jen panelu: začíná hned za paletou nástrojů.
  const panel = (await page.getByTestId('cab-editor-props').boundingBox())!;
  expect(panel.x).toBeLessThan(110);
  await page.getByRole('tab', { name: /1\.NP/ }).first().click();
  await expect(page.getByTestId('infobox')).toBeVisible();
});

test(`${T}: volby jsou dlaždice s velkou kresbou a názvem pod ní, nic se nezkrátí ani nepřeteče`, async ({
  page,
}) => {
  await openEditor(page);
  const panel = page.getByTestId('cab-editor-props');
  const names: Record<string, readonly (readonly [string, RegExp])[]> = {
    sokl: [['cp-plinth', /Bez soklu.*Zapuš.*Před/s]],
    cela: [
      ['cp-front', /Otevřená.*Pant vlevo.*Pant vpravo.*Pár dvířek.*Zásuvky.*Pevná výplň/s],
      ['cp-overlay', /Naložený.*přes celý bok.*naložený.*přes půl boku.*Vložený.*mezi boky/s],
    ],
    vzhled: [
      ['cp-style', /Hladké.*Rámová/s],
      ['cp-handle', /Bez.*Madlo.*Knoflík.*Lišta.*Tlačný/s],
    ],
  };
  for (const [g, sets] of Object.entries(names)) {
    await page.getByTestId(`cp-row-${g}`).click();
    for (const [testid, text] of sets) {
      await expect(page.getByTestId(testid)).toContainText(text);
      const tiles = await page.getByTestId(testid).evaluate((box) =>
        [...box.querySelectorAll('button')].map((b) => {
          const pic = b.querySelector('svg')!.getBoundingClientRect();
          const name = b.querySelector('.cp-tn')!.getBoundingClientRect();
          return {
            wide: pic.width / b.getBoundingClientRect().width,
            height: pic.height,
            below: name.top >= pic.bottom - 1,
            cut: b.scrollWidth > b.clientWidth + 1,
          };
        }),
      );
      for (const t of tiles) {
        expect(t.wide).toBeGreaterThan(0.8);
        expect(t.height).toBeGreaterThan(44);
        expect(t.below).toBe(true);
        expect(t.cut).toBe(false);
      }
    }
    const [scroll, client] = await panel.evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
    expect(scroll).toBeLessThanOrEqual(client);
  }
});

test(`${T}: řádek otevřené skupiny zůstane vidět, i když se skupina nad ním sbalí`, async ({ page }) => {
  await openEditor(page);
  await page.setViewportSize({ width: 1366, height: 560 });
  const panel = page.getByTestId('cab-editor-props');
  for (const g of ['cela', 'mat', 'vnitrek']) {
    await page.getByTestId(`cp-row-${g}`).click();
    await expect(page.getByTestId(`cp-group-${g}`)).toHaveClass(/open/);
    const [row, box] = [await page.getByTestId(`cp-row-${g}`).boundingBox(), await panel.boundingBox()];
    expect(row!.y).toBeGreaterThanOrEqual(box!.y - 1);
    expect(row!.y + row!.height).toBeLessThanOrEqual(box!.y + box!.height + 1);
  }
});

test(`${T}: číslo v mm potvrdí odchod z pole a zesílí svoji kótu; klik do obrázku vybere přihrádku`, async ({
  page,
}) => {
  await openEditor(page);
  const width = page.getByTestId('cp-width');
  await width.fill('1500');
  const stroke = (sel: string) =>
    page
      .locator(`.cp ${sel}`)
      .first()
      .evaluate((e) => parseFloat(getComputedStyle(e).strokeWidth));
  expect(await stroke('.d-W.d-dim')).toBeGreaterThan(await stroke('.d-H.d-dim'));
  await width.blur();
  await expect(page.getByTestId('cp-sum-rozmery')).toHaveText('1500 × 2200 × 600');
  await page.getByTestId('cp-row-vnitrek').click();
  await page.getByTestId('cp-columns-plus').click();
  await page.getByTestId('cp-space-2').click();
  await expect(page.getByTestId('cp-group-vnitrek')).toContainText('přihrádka 2 z 2');
});

test(`${T}: Editor 2D má společné záhlaví s Hotovo; bez přepínače původní`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  for (const [query, r7] of [
    ['./?flags=rozhrani-editory', true],
    ['./', false],
  ] as const) {
    await page.goto(query);
    await page.waitForFunction(() => !!window.__bim);
    await page.getByTestId('tab-library2d').click();
    await page.getByTestId('library2d-new').click();
    await expect(page.getByTestId('editor2d')).toBeVisible();
    await expect(page.locator('.edh')).toHaveCount(r7 ? 1 : 0);
    if (!r7) continue;
    await expect(page.getByTestId('editor2d-title')).toBeVisible();
    await page.getByTestId('editor2d-done').click();
    await expect(page.getByTestId('editor2d')).toHaveCount(0);
  }
});
