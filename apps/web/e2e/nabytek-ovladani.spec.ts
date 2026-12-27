// Rychlejší ovládání nábytku (průchod nábytkem 27. 12. 2026): LED jen do přihrádky, kontejner ke stolu, výkres obkladu
// za linkou, pole nástroje Čára a poslední řada dlaždic v okně 1366 × 768. Skutečnou myší, model jen čteme.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup, frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'průchod nábytkem 2026-12-27';

const small = async (page: Page, query = '') => {
  await openFlag(page, query);
  await page.setViewportSize({ width: 1366, height: 768 });
};
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}
/** Skříň 1 800 mm se třemi sloupci v otevřeném editoru. */
async function openCabinet(page: Page) {
  await small(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 1800, height: 2200, depth: 600, shelves: 0, doors: 0 };
  const made = await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
  const cabinetId = made[0] as string;
  await run(page, 'cabinet.splitSpace', { cabinetId, path: [], dir: 'cols', count: 3 });
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 450));
  await clickAt(page, 900, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cm-page')).toBeVisible();
  const fittings = () => page.evaluate((id) => window.__bim!.model().cabinets[id]?.fittings ?? [], cabinetId);
  return { cabinetId, fittings };
}

test(`${T} / LED 1: klik do přihrádky dá pásek jen do ní, tlačítko do všech`, async ({ page }) => {
  const { fittings } = await openCabinet(page);
  await addGroup(page, 'kovani');
  await page.getByTestId('cm-page').getByTestId('cm-fn-led').click();
  const p = await frontPoint(page, 900, 1200);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await fittings()).length).toBe(1);
  expect((await fittings())[0]).toMatchObject({ kind: 'led', x: expect.any(Number) });
  await shot(page, 'led');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await fittings()).length).toBe(0);
  await addGroup(page, 'kovani');
  await page.getByTestId('cm-page').getByTestId('cm-fn-led').click();
  await page.getByTestId('cm-led-all').click();
  await expect.poll(async () => (await fittings()).length).toBe(3);
});

test(`${T} / kontejner 2: Nový kus › Stoly › Kontejner klikem do půdorysu`, async ({ page }) => {
  await small(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 450));
  const palette = page.getByTestId('palette');
  await palette.getByTestId(/^pal-(tool-newFurniture|furniture)$/).click();
  await page.getByTestId('cm-new-tab-stoly').click();
  await shot(page, 'kontejner-dlazdice');
  await page.getByTestId('cm-new-d_kontejner').click();
  await clickAt(page, 1000, 1000);
  await expect(page.getByTestId('cab-editor-main')).toBeVisible();
  await shot(page, 'kontejner');
  const c = await page.evaluate(() => Object.values(window.__bim!.model().cabinets)[0]);
  expect(c?.boards.filter((b) => b.role === 'drawerFront')).toHaveLength(3);
});

test(`${T} / výkres obkladu 4: z editoru linky se otevře stěna za ní`, async ({ page }) => {
  await small(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const typeId = await page.evaluate(() => Object.keys(window.__bim!.model().wallTypes)[0]);
  const points = [
    { x: 0, y: 0 },
    { x: 0, y: 4000 },
    { x: 6000, y: 4000 },
    { x: 6000, y: 0 },
  ];
  const walls = await run(page, 'wall.chain', { storeyId, typeId, points, closed: true });
  await run(page, 'room.create', { storeyId, point: { x: 5000, y: 800 }, name: 'Kuchyně' });
  const at = { x: 1500, y: 3900 };
  await run(page, 'assembly.createRow', { kind: 'kitchen', wallId: walls[1], point: at, width: 2400 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 550));
  await clickAt(page, 1500, 3500);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId('cm-set-vykres').click();
  await shot(page, 'linka-vykres');
  await page.getByTestId('asm-wall-drawing').click();
  await expect(page.getByRole('tab', { selected: true }).first()).toContainText('Kuchyně');
  await shot(page, 'obklad');
});

test(`${T} / nástroj Čára 5: pole vlastností se v okně 1366 × 768 vejdou do panelu`, async ({ page }) => {
  await small(page);
  await page.getByTestId('pal-line').click();
  await page.keyboard.press('Escape');
  const box = page.locator('.line-props').first();
  await expect(box).toBeVisible();
  await shot(page, 'cara');
  expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  // Zkrácený text je celý v bublině (šířka písma se mezi počítači liší).
  const titles = await box
    .locator('.pv-current')
    .evaluateAll((els) => els.map((e) => [e.getAttribute('title'), e.textContent]));
  expect(titles.length).toBeGreaterThan(2);
  for (const [title, text] of titles) expect(text).toBe(title);
});

test(`${T} / hlášky 6: dlaždice z poslední řady zůstane po kliknutí celá nad hláškou`, async ({ page }) => {
  await openCabinet(page);
  await addGroup(page, 'calouneni');
  const body = page.getByTestId('cm-page');
  await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const last = body.locator('.cm-t').last();
  const before = (await body.boundingBox())!;
  await last.click();
  await expect(page.getByTestId('cm-tool')).toBeVisible();
  await expect.poll(async () => (await body.boundingBox())!.height).toBeLessThan(before.height);
  await shot(page, 'hlaska');
  const gap = async () => {
    const [p, t] = [(await body.boundingBox())!, (await last.boundingBox())!];
    return p.y + p.height - (t.y + t.height);
  };
  await expect.poll(gap).toBeGreaterThanOrEqual(0);
});

/** Klik na kótu velkého pohledu s danou hodnotou a nová míra. */
async function retypeDim(page: Page, value: number, next: number) {
  const main = page.getByTestId('cab-editor-main');
  const dims = () =>
    main.evaluate((e) => JSON.parse(e.dataset['dims'] ?? '[]') as [number, number, number][]);
  await expect.poll(async () => (await dims()).some((d) => d[2] === value)).toBe(true);
  const hit = (await dims()).filter((d) => d[2] === value).at(-1)!;
  const box = (await main.boundingBox())!;
  await page.mouse.click(box.x + hit[0], box.y + hit[1]);
  await page.keyboard.type(String(next));
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dims()).some((d) => d[2] === next)).toBe(true);
}

test(`${T} / světlost 7: kóta vybrané přihrádky jde přepsat v čele i v řezu`, async ({ page }) => {
  const { cabinetId } = await openCabinet(page);
  await run(page, 'cabinet.splitSpace', { cabinetId, path: [1], dir: 'rows', count: 2 });
  const p = await frontPoint(page, 1000, 1700);
  await page.mouse.click(p.x, p.y);
  await retypeDim(page, 576, 700);
  await retypeDim(page, 1073, 800);
  await shot(page, 'svetlost');
  await page.locator('.cab-thumb').first().click();
  await retypeDim(page, 800, 900);
  await shot(page, 'svetlost-rez');
});

test(`${T} / výkres kusu 3 a varování 8: tlačítko nahoře, klik na označení vybere dílec`, async ({
  page,
}) => {
  const { cabinetId } = await openCabinet(page);
  await run(page, 'cabinet.setCorpus', { cabinetId, width: 3200 });
  await run(page, 'cabinet.splitSpace', { cabinetId, path: [1], dir: 'rows', count: 2 });
  const link = page.locator('[data-testid^="warn-board-"]').first();
  await link.hover();
  await shot(page, 'varovani');
  await link.click();
  await expect(page.getByTestId('cm-page')).toContainText(/polic/i);
  await page.getByTestId('cab-editor-drawing').click();
  await expect(page.getByRole('tab', { selected: true }).first()).toContainText('čelo');
});

for (const width of [1117, 1366])
  test(`${T} / výkres kusu 3: název pohledu je v okně ${width} px celý, zmenší se tlačítka`, async ({
    page,
  }) => {
    await openCabinet(page);
    await page.setViewportSize({ width, height: 768 });
    const title = page.getByTestId('cab-editor-title');
    const cut = () => title.evaluate((e) => e.scrollWidth - e.clientWidth);
    await expect(title).toContainText('Čelo');
    await expect.poll(cut).toBeLessThanOrEqual(0);
    await shot(page, `hlava-celo-${width}`);
    await page.locator('.cab-thumb').first().click();
    await expect(title).toHaveText(/Řez – pohled do(leva|prava)/);
    await expect.poll(cut).toBeLessThanOrEqual(0);
    await shot(page, `hlava-rez-${width}`);
    // Tlačítka zůstala, každé má popisek při najetí.
    await expect(page.getByTestId('cab-editor-save-atyp')).toHaveAttribute('title', /Uložit do knihovny/);
    await page.getByTestId('cab-editor-drawing').click();
    await expect(page.getByRole('tab', { selected: true }).first()).toContainText('čelo');
  });
