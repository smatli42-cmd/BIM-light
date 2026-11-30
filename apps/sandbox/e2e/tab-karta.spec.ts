// Připomínka uživatele 2026-11-30 (Tab a karta prvku): „Když vybírám v půdorysu tabulátorem prvky nad sebou,
// musí se měnit info o tom, co je zrovna vybrané.“ Karta prvku ukazuje vždy kandidáta Tabu (jako tooltip
// v Revitu) – po Tabu hned, bez prodlevy, s pořadím „2 / 3 – Tab další“; Shift+Tab zpět; klik ho vybere.
import { expect, test, type Page } from '@playwright/test';
import { moveTo } from './helpers.ts';

const sel = (page: Page) => page.evaluate(() => window.__bim!.selection());

test.describe('připomínka uživatele 2026-11-30 / Tab', () => {
  test('připomínka uživatele 2026-11-30 / Tab: v půdorysu karta prvku sleduje kandidáta Tabu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=tab-karta');
    await page.waitForFunction(() => !!window.__bim);
    await page.evaluate(() => window.__bim!.setView(0.1, 250, 700));
    const card = page.getByTestId('hover-card');
    const order = page.getByTestId('hover-card-order');
    // Uprostřed místnosti: nahoře místnost, pod ní podlahová deska.
    await moveTo(page, 3000, 1500);
    await expect(card).toBeVisible({ timeout: 3000 });
    await expect(card).toContainText('Místnost');
    await expect(order).toHaveCount(0);
    // Tab: karta se hned přepne na desku (bez čekání ½ s) a ukáže pořadí.
    await page.keyboard.press('Tab');
    await expect(card).toContainText('Podlaha', { timeout: 300 });
    await expect(order).toHaveText(/2 \/ 2 – Tab další/, { timeout: 300 });
    // Shift+Tab zpět na místnost.
    await page.keyboard.press('Shift+Tab');
    await expect(card).toContainText('Místnost', { timeout: 300 });
    await expect(order).toHaveText(/1 \/ 2/);
    // Tab a klik vybere desku, karta zůstane na ní.
    await page.keyboard.press('Tab');
    await page.mouse.down();
    await page.mouse.up();
    const s = await sel(page);
    expect(s.slabs).toHaveLength(1);
    expect(s.rooms).toHaveLength(0);
    await expect(card).toContainText('Podlaha', { timeout: 300 });
    // Nad trámem v desce: trám → místnost → deska.
    await moveTo(page, 3000, 3000);
    await expect(order).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(order).toHaveText(/2 \/ 3/, { timeout: 300 });
    await expect(card).toContainText('Místnost');
    await page.keyboard.press('Tab');
    await expect(card).toContainText('Podlaha', { timeout: 300 });
    await expect(order).toHaveText(/3 \/ 3/);
    // Pohyb mimo prvky Tab zruší a karta zmizí.
    await moveTo(page, -3000, -3000);
    await expect(card).toHaveCount(0);
  });

  test('připomínka uživatele 2026-11-30 / Tab: ve 3D karta prvku sleduje kandidáta Tabu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=skupiny&3d');
    await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
    const at = await page.evaluate(() => {
      const m = window.__bim!.model();
      const g = Object.values(m.groups).find((x) => m.groupTypes[x.typeId]?.name === 'Pergola P1')!;
      for (const id of g.memberIds) {
        if (m.elements[id]?.category !== 'beam') continue;
        const p = window.__bim3d!.hitOf(id);
        if (p) return p;
      }
      return null;
    });
    expect(at).not.toBeNull();
    // Klik do 3D okna (aktivní okno přijímá Tab) vybere skupinu pergoly.
    await page.mouse.click(at!.x, at!.y);
    const card = page.getByTestId('hover-card');
    const order = page.getByTestId('hover-card-order');
    await page.keyboard.press('Tab');
    await expect(order).toHaveText(/2 \/ \d – Tab další/, { timeout: 300 });
    const first = await card.textContent();
    await page.keyboard.press('Tab');
    await expect(order).not.toHaveText(/^2 \//, { timeout: 300 });
    expect(await card.textContent()).not.toBe(first);
    await page.keyboard.press('Shift+Tab');
    await expect(order).toHaveText(/2 \/ \d/, { timeout: 300 });
    await page.mouse.move(at!.x + 300, at!.y + 300, { steps: 3 });
    await expect(order).toHaveCount(0);
  });

  test('připomínka uživatele 2026-11-30 / Tab: v okně řezu karta prvku sleduje kandidáta Tabu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto('./?ukazka=skupiny');
    await page.waitForFunction(() => !!window.__bim);
    await page.getByTestId('ct-project').click();
    await page.getByTestId('open-section-Řez A').click();
    const c = page.getByTestId('section-canvas');
    await expect(c).toHaveAttribute('data-view', /"s"/);
    const box = (await c.boundingBox())!;
    const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as {
      s: number;
      ox: number;
      oy: number;
    };
    // Sloupek vazby (u = 4000, z = 1000): skupina, pak sloupek.
    const p = { x: box.x + v.ox + 4000 * v.s, y: box.y + v.oy - 1000 * v.s };
    await page.mouse.move(p.x, p.y, { steps: 2 });
    const card = page.getByTestId('hover-card');
    const order = page.getByTestId('hover-card-order');
    await page.keyboard.press('Tab');
    await expect(card).toBeVisible({ timeout: 300 });
    await expect(order).toHaveText(/2 \/ \d – Tab další/);
    await page.keyboard.press('Shift+Tab');
    await expect(order).toHaveText(/1 \/ \d/, { timeout: 300 });
  });
});
