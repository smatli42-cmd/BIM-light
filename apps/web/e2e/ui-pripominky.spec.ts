// Připomínky uživatele ke grafickému rozhraní (2026-11-30): aktivní ikona si při najetí myší nechá
// podbarvení, karta prvku u oken, dveří a trámů, malá tlačítka „Zobrazení v okně“, nižší záhlaví 3D okna.
import { expect, test, type Locator, type Page } from './base.ts';
import { clickAt, moveTo, open, room, run } from './helpers.ts';

const bg = (l: Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor);

/** Barva pozadí tlačítka před najetím a po najetí myší (po doběhnutí přechodu). */
async function hoverBg(page: Page, l: Locator): Promise<[string, string]> {
  await page.mouse.move(1, 1);
  await page.waitForTimeout(250);
  const before = await bg(l);
  await l.hover();
  await page.waitForTimeout(250);
  return [before, await bg(l)];
}

test.describe('připomínky UI 2026-11-30', () => {
  test('připomínky UI 2026-11-30 / 1: aktivní ikona i textové tlačítko si při najetí myší nechají podbarvení', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=dum&3d');
    await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
    // Ikona Otáčet je zapnutá (aria-pressed), Persp. je aktivní (třída active).
    for (const id of ['view3d-orbit', 'view3d-persp']) {
      const btn = page.getByTestId(id);
      const [before, during] = await hoverBg(page, btn);
      expect(before, id).not.toBe('rgba(0, 0, 0, 0)');
      expect(during, id).toBe(before);
    }
    // Neaktivní ikona se při najetí myší podbarví (hover funguje dál).
    const pan = page.getByTestId('view3d-pan');
    const [b0, b1] = await hoverBg(page, pan);
    expect(b1).not.toBe(b0);
  });

  test('připomínky UI 2026-11-30 / 1: karta prvku po najetí myší i u okna, dveří a trámu', async ({
    page,
  }) => {
    await open(page);
    await room(page);
    await page.keyboard.press('Shift+O');
    await clickAt(page, 2000, 0);
    await page.keyboard.press('Shift+D');
    await page.getByTestId('new-window-type').click();
    await page.getByTestId('new-window-type-dvere-1k').click();
    await clickAt(page, 0, 1500);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const storeyId = await page.evaluate(() => window.__bim!.storeyId());
    await run(page, 'beam.create', {
      storeyId,
      role: 'purlin',
      start: { x: 1000, y: 1500, z: 2500 },
      end: { x: 3000, y: 1500, z: 2500 },
    });
    const card = page.getByTestId('hover-card');
    const expectCard = async (x: number, y: number, text: RegExp) => {
      await moveTo(page, x, y - 2000);
      await expect(card).toHaveCount(0);
      await moveTo(page, x, y);
      await expect(card).toBeVisible({ timeout: 3000 });
      await expect(card).toContainText(text);
    };
    await expectCard(2000, 0, /Okno O1[\s\S]*900 × 1[\s\S]*Parapet[\s\S]*Stav/);
    await expectCard(0, 1500, /Dveře D1/);
    await expectCard(2000, 1500, /Vaznice[\s\S]*Trám · 1\.NP/);
    // Klik kartu schová.
    await clickAt(page, 2000, 1500);
    await expect(card).toHaveCount(0);
  });

  test('připomínky UI 2026-11-30 / 1: tlačítka Zobrazení v okně se vejdou do sloupce vlastností', async ({
    page,
  }) => {
    await open(page);
    await room(page);
    await clickAt(page, 2000, 0);
    const box = (await page.getByTestId('temp-buttons').boundingBox())!;
    const panel = (await page.getByTestId('temp-section').boundingBox())!;
    for (const b of await page.getByTestId('temp-buttons').locator('button').all()) {
      const r = (await b.boundingBox())!;
      expect(r.x + r.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      expect(r.height).toBeLessThan(32);
    }
    expect(box.width).toBeLessThanOrEqual(panel.width + 0.5);
  });

  test('připomínky UI 2026-11-30 / 2: 3D okno bez záhlaví – záložky v pruhu nad oknem, rozsah v jedné nabídce', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=dum&3d');
    await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
    const win = page.getByTestId('window-3d');
    await expect(win.locator('.window-head')).toHaveCount(0);
    const tabs = (await page.getByTestId('window-tabs-3d').boundingBox())!;
    // Revize rozhraní R2: záložky jsou v pruhu nad oknem, Zavřít zůstává v okně.
    const box = (await win.boundingBox())!;
    expect(tabs.y + tabs.height).toBeLessThanOrEqual(box.y + 1);
    await expect(page.getByTestId('view3d-close')).toBeVisible();
    // Název pohledu je štítek v modelu, ne řádek záhlaví.
    await expect(page.getByTestId('window-3d-title')).toHaveText('3D · Celý model');
    const canvas = (await page.getByTestId('canvas-3d').boundingBox())!;
    const title = (await page.getByTestId('window-3d-title').boundingBox())!;
    expect(title.y).toBeGreaterThanOrEqual(canvas.y);
    // Pohled, fáze a podlaží jsou jedna nabídka.
    await expect(page.getByTestId('view3d-scope')).toContainText('Všechna podlaží');
    await page.getByTestId('view3d-scope').click();
    await expect(page.getByTestId('view3d-phase-Vše')).toBeVisible();
    await expect(page.getByTestId('view3d-storeys-all')).toBeVisible();
  });
});
