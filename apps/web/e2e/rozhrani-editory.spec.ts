// Prohlížečový test: revize rozhraní R7 A – panel editoru skříně vlevo
// (menu nábytku: skupiny s obrázky, jedna otevřená), výběr přihrádky a záhlaví bez Hotovo; okno 1366 px.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup as openAddGroup, frontPoint } from './nabytek-helpers.ts';

const T = 'navrh-revize-rozhrani / R7 A';

/** Skupina pro celou skříň: vybranou přihrádku (vybere ji i skupina Čela) nejdřív pustí. */
async function addGroup(page: Page, g: string) {
  const unpick = page.getByTestId('cm-unpick');
  if (await unpick.isVisible()) await unpick.click();
  await openAddGroup(page, g);
}

async function openEditor(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 1800, height: 2200, depth: 600 };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  await clickAt(page, 900, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
}

test(`${T}: panel skříně vlevo – skupiny s obrázky, jedna otevřená, rozměry v Nastavit, nic nepřetéká při 1366 px`, async ({
  page,
}) => {
  await openEditor(page);
  const panel = page.getByTestId('cab-editor-props');
  const big = page.getByTestId('cab-stage');
  expect((await panel.boundingBox())!.x).toBeLessThan((await big.boundingBox())!.x);
  const fits = async () => {
    const [scroll, client] = await panel.evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
    expect(scroll).toBeLessThanOrEqual(client + 1);
  };
  await fits();
  await addGroup(page, 'cela');
  await expect(page.getByTestId('cm-back')).toContainText('Čela');
  await expect(page.getByTestId('cm-group-vnitrek')).toHaveCount(0);
  await fits();
  // Čela bez výběru platí pro celou skříň, nic se nevybere.
  await expect(page.getByTestId('cm-unpick')).toHaveCount(0);
  await page.getByTestId('cm-tab-nastavit').click();
  for (const [k, v] of [
    ['width', '1800'],
    ['height', '2200'],
    ['depth', '600'],
  ] as const)
    await expect(page.getByTestId(`cm-${k}`)).toHaveValue(v);
  await expect(page.getByTestId('cm-set-materialy').locator('small')).not.toBeEmpty();
  await fits();
  await expect(page.getByTestId('cab-editor-done')).toHaveCount(0);
});

test(`${T}: dlaždice čela mění vybranou přihrádku; Zpět vrátí jedním krokem`, async ({ page }) => {
  await openEditor(page);
  const p = await frontPoint(page, 900, 1100);
  await page.mouse.click(p.x, p.y);
  await openAddGroup(page, 'cela');
  const pressed = (fn: string, on: string) =>
    expect(page.getByTestId(`cm-fn-${fn}`)).toHaveAttribute('aria-pressed', on);
  await pressed('dvL', 'true');
  await page.getByTestId('cm-fn-otevrena').click();
  await pressed('otevrena', 'true');
  await pressed('dvL', 'false');
  await page.getByTestId('undo').click();
  await pressed('dvL', 'true');
});

test(`${T}: s otevřeným editorem skříně nejsou Vlastnosti vidět, v půdorysu se vrátí`, async ({ page }) => {
  await openEditor(page);
  await expect(page.getByTestId('infobox')).toHaveCount(0);
  await expect(page.getByTestId('splitter-infobox')).toHaveCount(0);
  await expect(page.getByTestId('cm-title')).toBeVisible();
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
  const names: Record<string, RegExp> = {
    sokl: /Bez soklu.*Ustoupený.*Lícující.*Nožky s krycí lištou/s,
    cela: /Dvířka, pant vlevo.*pant vpravo.*Pár dvířek.*Naložený.*Polonaložený.*Vložený.*Zásuvky stejné.*Pevná výplň.*Otevřená/s,
    vzhled: /Hladk.*Rámov.*Naložený.*Polonaložený.*Vložený/s,
    uchytky: /Madlo.*Knoflík.*Lišta v hraně.*Na zatlačení.*Bez úchytky/s,
  };
  for (const [g, text] of Object.entries(names)) {
    await addGroup(page, g);
    const body = page.getByTestId('cm-page');
    await expect(body).toContainText(text);
    const tiles = await body.locator('[data-testid^="cm-fn-"]').evaluateAll((all) =>
      all.map((b) => {
        const pic = b.querySelector('svg')!.getBoundingClientRect();
        const name = b.querySelector('span:not(.cm-pic)')!.getBoundingClientRect();
        return {
          id: b.getAttribute('data-testid'),
          wide: pic.width / b.getBoundingClientRect().width,
          height: pic.height,
          below: name.top >= pic.bottom - 1,
          cut: b.scrollWidth > b.clientWidth + 1,
        };
      }),
    );
    expect(tiles.length).toBeGreaterThan(3);
    for (const t of tiles) {
      expect(t.wide, t.id!).toBeGreaterThan(0.6);
      expect(t.height, t.id!).toBeGreaterThan(44);
      expect(t.below, t.id!).toBe(true);
      expect(t.cut, t.id!).toBe(false);
    }
    const [scroll, client] = await panel.evaluate((e) => [e.scrollWidth, e.clientWidth] as const);
    expect(scroll).toBeLessThanOrEqual(client);
  }
});

test(`${T}: číslo v mm potvrdí odchod z pole; klik do obrázku vybere přihrádku`, async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('cm-tab-nastavit').click();
  const width = page.getByTestId('cm-width');
  await width.fill('1500');
  await width.blur();
  const cabinet = () => page.evaluate(() => Object.values(window.__bim!.model().cabinets)[0]!);
  await expect.poll(async () => (await cabinet()).corpus?.width).toBe(1500);
  await run(page, 'cabinet.splitSpace', { cabinetId: (await cabinet()).id, path: [], dir: 'cols', count: 2 });
  await addGroup(page, 'vestavby');
  await page.getByTestId('cp-space-2').click();
  await expect(page.getByTestId('cab-editor-pic')).toHaveAttribute('data-picked', '[[1]]');
});

test(`${T}: Editor 2D má společné záhlaví s Hotovo`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-library2d').click();
  await page.getByTestId('library2d-new').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.locator('.edh')).toHaveCount(1);
  await expect(page.getByTestId('editor2d-title')).toBeVisible();
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
});
