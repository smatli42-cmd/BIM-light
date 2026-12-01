// Pokyn uživatele 2026-12-01: strop podkroví napojený na šikmou střechu jedním klikem (vzor Archicad) –
// nástroj Spojit prvky (E): klik na strop, pak na střechu; info box stropu › Napojení na střechu.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, moveTo, open, run, selection } from './helpers.ts';

const join = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const s = Object.values(m.elements).find((e) => e.category === 'slab');
    return s?.category === 'slab' ? (s.roofJoin ?? null) : null;
  });

const idOf = (page: Page, category: string) =>
  page.evaluate(
    (c) => Object.values(window.__bim!.model().elements).find((e) => e.category === c)!.id,
    category,
  );
const slabId = (page: Page) => idOf(page, 'slab');
const roofId = (page: Page) => idOf(page, 'roof');

/** Sedlová střecha 6 × 5 m 45° (ref +3,000) a strop podkroví S1 +4,800 nakreslený užší. */
async function scene(page: Page) {
  await page.evaluate(() => {
    const h = window.__bim!;
    const m = h.model();
    const roofType = Object.values(m.roofTypes).find((t) => t.mark === 'R1')!.id;
    const ceiling = Object.values(m.slabTypes).find((t) => t.slabFunction === 'ceiling')!.id;
    const rect = { a: { x: 0, y: 0 }, b: { x: 6000, y: 5000 } };
    h.run('roof.create', { storeyId: h.storeyId(), typeId: roofType, rect, shape: 'gable', slope: 45 });
    h.run('slab.create', {
      storeyId: h.storeyId(),
      typeId: ceiling,
      rect: { a: { x: 0, y: 2000 }, b: { x: 6000, y: 3000 } },
      topOffset: 4800,
    });
  });
}

test.describe('pokyn uživatele 2026-12-01 / strop podkroví napojený na střechu', () => {
  test('strop-strecha: Spojit prvky (E) – klik na strop a na střechu napojí strop na obě roviny', async ({
    page,
  }) => {
    await open(page);
    await scene(page);
    await page.keyboard.press('e');
    await clickAt(page, 3000, 2500);
    expect((await selection(page)).slabs).toHaveLength(1);
    await clickAt(page, 3000, 800);
    await expect.poll(() => join(page)).toMatchObject({ planes: [0, 2] });
    // Undo vrátí strop bez napojení (jeden příkaz slab.joinRoof).
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    await expect.poll(() => join(page)).toBeNull();
  });

  test('strop-strecha: info box stropu – Zrušit napojení a Napojit na střechu', async ({ page }) => {
    await open(page);
    await scene(page);
    await run(page, 'slab.joinRoof', { slabId: await slabId(page), roofId: await roofId(page) });
    // Výběr stropu pod střechou: Tab na kandidáta „Strop“ a klik (karta prvku sleduje kandidáta Tabu).
    await moveTo(page, 3000, 2500);
    const card = page.getByTestId('hover-card');
    await expect(card).toBeVisible({ timeout: 3000 });
    for (let i = 0; i < 3 && !(await card.textContent())?.includes('Strop'); i++)
      await page.keyboard.press('Tab');
    await expect(card).toContainText('Strop');
    await page.mouse.down();
    await page.mouse.up();
    expect((await selection(page)).slabs).toHaveLength(1);
    await expect(page.getByTestId('slab-roof-join')).toContainText('R1');
    await expect(page.getByTestId('slab-roof-shared')).toHaveText('3');
    await page.getByTestId('slab-roof-unjoin').click();
    await expect.poll(() => join(page)).toBeNull();
    await page.getByTestId('slab-roof-join-btn').click();
    await expect.poll(() => join(page)).toMatchObject({ planes: [0, 2] });
  });
});
