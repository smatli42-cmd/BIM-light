// Prohlížečové testy: Del / Backspace ve 3D okně smaže výběr (připomínka uživatele 2026-11-29: „vyberu
// střechu ve 3D a Del ji nesmaže“). Stejný příkaz selection.delete jako v půdorysu, Ctrl+Z vrátí.
import { expect, test, type Page } from '@playwright/test';
import type { Element } from '@bim-light/core';
import { model } from './helpers.ts';

async function solo3D(page: Page, scene: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?ukazka=${scene}`);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-3d-3D').click();
  await expect(page.getByTestId('window')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
}

async function clickIn3D(page: Page, category: string) {
  const m = await model(page);
  const els = Object.values(m.elements as unknown as Record<string, Element>);
  // Jen ruční prvky (ne trámy generátoru krovu – jsou pod střechou a je jich moc).
  const ids = els
    .filter((e) => e.category === category && !('generator' in e && e.generator))
    .map((e) => e.id);
  const [id, at] = await page.evaluate((list) => {
    for (const x of list) {
      const p = window.__bim3d!.hitOf(x);
      if (p) return [x, p] as const;
    }
    throw new Error('prvek není ve 3D vidět');
  }, ids);
  await page.mouse.click(at.x, at.y);
  return id;
}

const exists = async (page: Page, id: string) => !!(await model(page)).elements[id];

test('3D okno: Del smaže vybranou střechu, Ctrl+Z ji vrátí; Backspace smaže stěnu', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=dum&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const roof = await clickIn3D(page, 'roof');
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs)).toEqual([roof]);
  await page.keyboard.press('Delete');
  await expect.poll(() => exists(page, roof)).toBe(false);
  await page.keyboard.press('Control+z');
  await expect.poll(() => exists(page, roof)).toBe(true);
  // Stěna: Backspace jako v půdorysu.
  const wall = await clickIn3D(page, 'wall');
  await page.keyboard.press('Backspace');
  await expect.poll(() => exists(page, wall)).toBe(false);
});

test('3D místo jediného okna (z Obsahu): Del smaže střechu, Backspace desku, Ctrl+Z vrátí', async ({
  page,
}) => {
  await solo3D(page, 'dum');
  const roof = await clickIn3D(page, 'roof');
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs)).toEqual([roof]);
  await page.keyboard.press('Delete');
  await expect.poll(() => exists(page, roof)).toBe(false);
  const slab = await clickIn3D(page, 'slab');
  await page.keyboard.press('Backspace');
  await expect.poll(() => exists(page, slab)).toBe(false);
  await page.keyboard.press('Control+z');
  await expect.poll(() => exists(page, slab)).toBe(true);
});

test('3D místo jediného okna: Del smaže trám, Ctrl+Z ho vrátí (scéna strecha-podlazi)', async ({ page }) => {
  await solo3D(page, 'strecha-podlazi');
  const beam = await clickIn3D(page, 'beam');
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().beams)).toEqual([beam]);
  await page.keyboard.press('Delete');
  await expect.poll(() => exists(page, beam)).toBe(false);
  await page.keyboard.press('Control+z');
  await expect.poll(() => exists(page, beam)).toBe(true);
});

test('3D místo jediného okna: klik na prvek skupiny vybere skupinu, Del ji smaže celou, Ctrl+Z vrátí', async ({
  page,
}) => {
  await solo3D(page, 'skupiny');
  const pergolas = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      return Object.values(m.groups).filter((g) => m.groupTypes[g.typeId]?.name === 'Pergola P1').length;
    });
  const n = await pergolas();
  const at = await page.evaluate(() => {
    const m = window.__bim!.model();
    const g = Object.values(m.groups).find((x) => m.groupTypes[x.typeId]?.name === 'Pergola P1')!;
    for (const id of g.memberIds) {
      const p = m.elements[id]?.category === 'beam' && window.__bim3d!.hitOf(id);
      if (p) return p;
    }
    throw new Error('trám pergoly není ve 3D vidět');
  });
  await page.mouse.click(at.x, at.y);
  await expect
    .poll(async () => (await page.evaluate(() => window.__bim!.selection().beams)).length)
    .toBeGreaterThan(1);
  await page.keyboard.press('Delete');
  await expect.poll(pergolas).toBe(n - 1);
  await page.keyboard.press('Control+z');
  await expect.poll(pergolas).toBe(n);
});
