// Revize 2026-12-24: ovládání 3D okna v prohlížeči (docs/revize/2026-12-24-rozhrani.md, RR-78, 89, 90).
import { expect, test, type Page } from './base.ts';

const drawn = (page: Page) =>
  expect.poll(() => page.evaluate(() => window.__bim3d?.drawn()), { timeout: 15_000 }).toBe(true);
const picked = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.selection().kinds));

test('základy 6, 15: Esc ve 3D místo jediného půdorysu zruší výběr (RR-78)', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=dum');
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-3d-3D').click();
  await expect(page.getByTestId('window')).toHaveCount(0);
  await drawn(page);
  const at = await page.evaluate(() => {
    const h = window.__bim3d!;
    for (const id of Object.keys(window.__bim!.model().elements)) {
      const p = h.hitOf(id);
      if (p) return p;
    }
    throw new Error('nic není ve 3D vidět');
  });
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => picked(page)).not.toEqual([]);
  await page.keyboard.press('Escape');
  await expect.poll(() => picked(page)).toEqual([]);
});

test('nahled-3d: Ořez se skříní ve výběru obejme jen skříň (RR-89)', async ({ page }) => {
  await page.goto('./?ukazka=nabytek&3d');
  await drawn(page);
  await page.evaluate(() => {
    const h = window.__bim!;
    h.pickCabinets([Object.keys(h.model().cabinets)[0]!]);
  });
  await page.getByTestId('view3d-box').click();
  const size = await page.evaluate(() => {
    const box = Object.values(window.__bim!.model().views3d)[0]!.sectionBox!;
    return Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
  });
  expect(size).toBeLessThan(4000);
});

test('prirucka-vzhledu 6: vymazané pole slunce nezapíše 0, Esc vrátí hodnotu (RR-90)', async ({ page }) => {
  await page.goto('./?ukazka=dum&3d');
  await drawn(page);
  const sun = () =>
    page.evaluate(() => {
      const { azimuth, altitude } = Object.values(window.__bim!.model().views3d)[0]!.sun;
      return { azimuth, altitude };
    });
  await page.getByTestId('view3d-sun').click();
  await page.getByTestId('view3d-sun-mode').selectOption('manual');
  const before = await sun();
  const field = page.getByTestId('view3d-sun-azimuth');
  await field.fill('');
  await field.press('Enter');
  expect(await sun()).toEqual(before);
  await field.fill('77');
  await field.press('Escape');
  await expect(field).toHaveValue(String(before.azimuth));
  await field.fill('120');
  await field.press('Enter');
  await expect.poll(async () => (await sun()).azimuth).toBe(120);
});
