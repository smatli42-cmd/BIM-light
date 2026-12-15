// Prohlížečové testy okna Editoru 2D (ED2, docs/STAV-editor-2d.md, přepínače ed1 + ed2): Knihovna 2D › Nový
// symbol, kreslení přes příkazový řádek (REC Enter, dva kliky), bod vložení číslem, Hotovo jedním krokem Zpět,
// Zahodit vrátí stav.
import { expect, test, type Page } from './base.ts';
import type { Model } from '@bim-light/core';
import { model } from './helpers.ts';

async function openNewSymbol(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=ed1,ed2');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-library2d').click();
  await page.getByTestId('library2d-new').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('drawing-canvas')).toHaveCount(0);
}

/** Klik do plátna okna v mm bloku (převod z data-view plátna). */
async function clickMm(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('editor2d-canvas');
  const view = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
    s: number;
    ox: number;
    oy: number;
  };
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + view.ox + x * view.s, box.y + view.oy - y * view.s);
}

const blockItems = (m: Model) => Object.values(m.drafts).filter((d) => d.owner.kind === 'block');

test('navrh-editor-2d-2 ED2 1, 3: Nový symbol, REC Enter a dva kliky, B Enter 5;5, Hotovo = jeden krok Zpět', async ({
  page,
}) => {
  await openNewSymbol(page);
  await page.getByTestId('editor2d-canvas').focus();
  await page.keyboard.type('rec');
  await expect(page.getByTestId('editor2d-cmd-input')).toContainText('rec');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('editor2d-tool-draftRect')).toHaveAttribute('aria-pressed', 'true');
  // Alt = bez přichycení, ať body sedí přesně.
  await page.keyboard.down('Alt');
  await clickMm(page, -10, -10);
  await clickMm(page, 10, 10);
  await page.keyboard.up('Alt');
  await expect.poll(async () => blockItems(await model(page)).length).toBe(1);
  await page.keyboard.press('Escape');
  await page.keyboard.type('b');
  await page.keyboard.press('Enter');
  await page.keyboard.type('5;5');
  await page.keyboard.press('Enter');
  const base = Object.values((await model(page)).blocks)[0]?.base;
  expect(base).toEqual({ x: 5, y: 5 });
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  await expect(page.getByTestId('drawing-canvas')).toBeVisible();
  await page.getByTestId('undo').click();
  const m = await model(page);
  expect(blockItems(m)).toHaveLength(0);
  expect(Object.values(m.blocks)[0]?.base).toEqual({ x: 0, y: 0 });
});

test('navrh-editor-2d-2 ED2 1, 3: F8 přepne ortho v liště, Zahodit vrátí stav při otevření', async ({
  page,
}) => {
  await openNewSymbol(page);
  const f8 = page.getByTestId('editor2d-F8');
  const before = await f8.getAttribute('aria-pressed');
  await page.getByTestId('editor2d-canvas').focus();
  await page.keyboard.press('F8');
  await expect(f8).not.toHaveAttribute('aria-pressed', before ?? '');
  await page.getByTestId('editor2d-tool-draftLine').click();
  await page.keyboard.down('Alt');
  await clickMm(page, 0, 0);
  await clickMm(page, 20, 0);
  await page.keyboard.up('Alt');
  await expect.poll(async () => blockItems(await model(page)).length).toBe(1);
  await page.getByTestId('editor2d-discard').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  expect(blockItems(await model(page))).toHaveLength(0);
  expect(Object.keys((await model(page)).blocks)).toHaveLength(1);
});
