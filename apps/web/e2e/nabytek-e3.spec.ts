// Prohlížečové testy editoru skříně E3 (navrh-editor-skrine 5, pořadí koordinátora 2026-12-11): kování
// a materiály z lišty editoru.
import { expect, test } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

test('navrh-editor-skrine E3: šatní tyč a dekor z palety – čela ořech, celá skříň antracit, Zpět', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('tb-rail').click();
  const fittings = () =>
    page.evaluate(
      (cid) =>
        (
          window.__bim!.query('cabinet.parts', { cabinetId: cid }) as { fittings: { kind: string }[] }[]
        )[0]!.fittings.map((f) => f.kind),
      id,
    );
  await expect.poll(fittings).toEqual(['rail']);
  const decor = (role: string) =>
    page.evaluate(
      ([cid, r]) => window.__bim!.model().cabinets[cid as string]!.roles[r as 'door']?.decor,
      [id, role],
    );
  await page.getByTestId('tb-paint-target').selectOption('fronts');
  await page.getByTestId('tb-paint-ltd-walnut').click();
  await expect.poll(() => decor('door')).toBe('ořech');
  expect(await decor('carcass')).toBe('bílá');
  await page.getByTestId('tb-paint-target').selectOption('cabinet');
  await page.getByTestId('tb-paint-ltd-anthracite').click();
  await expect.poll(() => decor('door')).toBe('antracit');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(() => decor('door')).toBe('ořech');
});

test('navrh-editor-skrine 2.4 / E3: tah příčky na čele – světlost s přichycením, kóta se přepočítá, jeden krok Zpět', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const width = () =>
    page.evaluate(
      (cid) =>
        (window.__bim!.query('cabinet.spaces', { cabinetId: cid }) as { spaces: { width: number }[] })
          .spaces[0]!.width,
      id,
    );
  const before = await width();
  // Kóty čela: první dvě čísla nahoře jsou sloupce – příčka leží mezi nimi (osa x mezi čísly).
  const dims = JSON.parse((await main.getAttribute('data-dims'))!) as [number, number, number][];
  const top = dims.filter((d) => d[2] === before).sort((a, b) => a[0] - b[0]);
  const x = (top[0]![0] + top[1]![0]) / 2;
  await page.mouse.move(box.x + x, box.y + box.height / 2);
  await page.mouse.down();
  for (let dx = 0; dx <= 24; dx += 4) await page.mouse.move(box.x + x + dx, box.y + box.height / 2);
  await page.mouse.up();
  await expect.poll(width).toBeGreaterThan(before);
  expect((await width()) % 10).toBe(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(width).toBe(before);
});

test('navrh-editor-skrine 2.6 / E3: šablona z nabídky s obrázky – šatní skříň, Zpět', async ({ page }) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('tb-template').click();
  await expect(page.getByTestId('cab-template-menu').locator('svg')).toHaveCount(6);
  await page.getByTestId('cab-template-wardrobe').click();
  const height = () =>
    page.evaluate(
      (cid) =>
        (window.__bim!.query('cabinet.list', { cabinetId: cid }) as { size: { height: number } }[])[0]!.size
          .height,
      id,
    );
  await expect.poll(height).toBe(2200);
  await expect(page.getByTestId('cab-template-menu')).toHaveCount(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(height).toBe(2000);
});

test('navrh-editor-skrine 5 / E3: tlačítko 3D otevřená otevře 3D okno, model se nezmění', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=editor-skrine');
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().cabinets)[0]!);
  const before = await page.evaluate((cid) => JSON.stringify(window.__bim!.model().cabinets[cid]), id);
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('cab-editor-3d-open').click();
  await expect(page.locator('[data-testid^="view3d"]').first()).toBeVisible();
  expect(await page.evaluate((cid) => JSON.stringify(window.__bim!.model().cabinets[cid]), id)).toBe(before);
});

test('navrh-nabytek-na-miru 3a / E3: Legenda dílců z editoru – výkaz po skupinách, druhý klik ho jen otevře', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=editor-skrine');
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('cab-editor-legend').click();
  const legends = () =>
    page.evaluate(
      () => Object.values(window.__bim!.model().schedules).filter((x) => x.source === 'cabinet-parts').length,
    );
  await expect.poll(legends).toBe(1);
  await expect(page.getByText('2 dvířka a čela').first()).toBeVisible();
  await expect(page.getByText('6 kování').first()).toBeVisible();
});
