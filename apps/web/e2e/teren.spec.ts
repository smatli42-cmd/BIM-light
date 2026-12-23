// Prohlížečové testy terénu (navrh-teren, etapa T1a): průvodce Vložit terén s falešnými odpověďmi ČÚZK, terén ve
// 3D, info box, výpadek služby, otevření bez internetu a vypnutý přepínač. Skutečné služby se nevolají.
import { answer } from '../src/ui/terrain/fake-cuzk.ts';
import { expect, test, type Page } from './base.ts';

const CUZK = /ags\.cuzk\.gov\.cz/;
const terrain = (page: Page) => page.evaluate(() => window.__bim3d?.terrain() ?? null);

/** Snímek o objednané velikosti: světlá a tmavá pole, ať je poznat, že na povrchu leží. */
const photo = (page: Page, px: number) =>
  page.evaluate((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d')!;
    for (let i = 0; i < 100; i++) {
      x.fillStyle = (i + Math.floor(i / 10)) % 2 ? '#5f7f52' : '#7f9a68';
      x.fillRect(((i % 10) * n) / 10, (Math.floor(i / 10) * n) / 10, n / 10, n / 10);
    }
    return c.toDataURL('image/jpeg', 0.8).split(',')[1]!;
  }, px);

/** Falešná síť; `down` = výšky neodpovídají. Vrací adresy, které program volal. */
async function fakeNet(page: Page, state: { down: boolean } = { down: false }) {
  const asked: string[] = [];
  await page.route(CUZK, async (route) => {
    const url = route.request().url();
    asked.push(url);
    const headers = { 'access-control-allow-origin': '*' };
    if (state.down && url.includes('dmr5g')) return route.abort();
    if (!url.includes('ORTOFOTO')) return route.fulfill({ headers, body: Buffer.from(answer(url)) });
    const px = Number(new URL(url).searchParams.get('size')!.split(',')[0]);
    return route.fulfill({
      headers,
      contentType: 'image/jpeg',
      body: Buffer.from(await photo(page, px), 'base64'),
    });
  });
  return asked;
}

async function openWizard(page: Page) {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.goto('./?flags=teren&ukazka=nastroj-3d');
  await page.getByTestId('tool-terrain').click();
  await expect(page.getByTestId('terrain-dialog')).toBeVisible();
}

async function insertTerrain(page: Page) {
  await page.getByTestId('terrain-search').fill('Riegrovy sady, Praha');
  await page.getByTestId('terrain-search').press('Enter');
  await expect(page.getByTestId('terrain-count')).toHaveText(/10.201/);
  await page.getByTestId('terrain-download').click();
  await page.getByTestId('terrain-insert').click();
  await expect.poll(() => terrain(page)).not.toBeNull();
}

test('navrh-teren T1a 1, 6, 7: vložit terén, info box, ±0,000, výběr, Del a Zpět', async ({ page }) => {
  const asked = await fakeNet(page);
  await openWizard(page);
  await page.getByTestId('terrain-search').fill('Riegrovy sady, Praha');
  await page.getByTestId('terrain-size-300').click();
  await page.getByTestId('terrain-size-200').click();
  expect(asked).toEqual([]);
  await insertTerrain(page);
  await expect(page.getByTestId('terrain-dialog')).toHaveCount(0);
  await expect(page.getByText('vybraný · ČÚZK, orientační, 2026')).toBeVisible();

  // Letecký snímek ukáže i uvedení zdroje.
  await expect(page.getByTestId('terrain-credit')).toHaveCount(0);
  await page.getByTestId('terrain-photo').check();
  await expect(page.getByTestId('terrain-credit')).toHaveText('Ortofoto © ČÚZK, 2026, CC BY 4.0');
  await expect.poll(async () => (await terrain(page))?.photo).toBe(true);

  // ±0,000 o půl metru výš: terén klesne o 500 mm, dům stojí.
  const before = (await terrain(page))!;
  const house = await page.evaluate(() => window.__bim3d!.elements().map((id) => window.__bim3d!.topOf(id)));
  await page.getByText('Poloha', { exact: true }).click();
  const zero = page.getByTestId('terrain-info-zero');
  const was = Number((await zero.inputValue()).replace(',', '.'));
  await zero.fill(String(was + 0.5).replace('.', ','));
  await zero.press('Enter');
  await expect.poll(async () => (await terrain(page))!.top).toBe(before.top - 500);
  expect(
    await page.evaluate(() => window.__bim3d!.elements().map((id) => window.__bim3d!.topOf(id))),
  ).toEqual(house);

  // Klik ve 3D: vedle terénu výběr zruší, na terén ho vybere; Del smaže, Zpět vrátí.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('terrain-source')).toHaveCount(0);
  const hit = (await page.evaluate(() => window.__bim3d!.terrainHit()))!;
  await page.mouse.click(hit.x, hit.y);
  await expect(page.getByTestId('terrain-source')).toBeVisible();
  await page.keyboard.press('Delete');
  await expect.poll(() => terrain(page)).toBeNull();
  await page.keyboard.press('Control+z');
  await expect.poll(() => terrain(page)).not.toBeNull();
});

test('navrh-teren T1a 4: výpadek výšek ohlásí česky, projekt se nezmění, Zkusit znovu dotáhne zbytek', async ({
  page,
}) => {
  const state = { down: true };
  await fakeNet(page, state);
  await openWizard(page);
  await page.getByTestId('terrain-search').fill('Riegrovy sady, Praha');
  await page.getByTestId('terrain-search').press('Enter');
  await expect(page.getByTestId('terrain-error')).toContainText('Projekt se nezměnil');
  // Maketa PR4: při výpadku jen mapa a Zkusit znovu.
  await expect(page.getByTestId('terrain-download')).toHaveCount(0);
  state.down = false;
  await page.getByTestId('terrain-retry').click();
  await expect(page.getByTestId('terrain-count')).toHaveText(/10.201/);
  await page.getByTestId('terrain-cancel').click();
  await expect(page.getByTestId('terrain-dialog')).toHaveCount(0);
  await expect(page).not.toHaveTitle(/^\*/);
});

test('navrh-teren T1a 3: projekt se po zavření otevře bez internetu se stejným terénem i snímkem', async ({
  page,
}) => {
  const asked = await fakeNet(page);
  await openWizard(page);
  await insertTerrain(page);
  await page.getByTestId('terrain-photo').check();
  await expect.poll(async () => (await terrain(page))?.photo).toBe(true);
  const before = await terrain(page);
  const calls = asked.length;
  await page.waitForTimeout(4000);
  await page.goto('./?flags=teren&3d');
  await page.getByRole('button', { name: 'Obnovit' }).click();
  await expect.poll(() => terrain(page)).toEqual(before);
  expect(asked).toHaveLength(calls);
});

test('navrh-teren T1a: vypnutý přepínač = dnešní stav, terén z projektu se nekreslí', async ({ page }) => {
  await page.goto('./?ukazka=teren&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  expect(await terrain(page)).toBeNull();
  await expect(page.getByTestId('tool-terrain')).toHaveCount(0);
});
