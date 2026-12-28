// Prohlížečové testy okna Editoru 2D (ED2, docs/STAV-editor-2d.md, přepínače ed1 + ed2): Knihovna 2D › Nový
// symbol, kreslení přes příkazový řádek (REC Enter, dva kliky), bod vložení číslem, Hotovo jedním krokem Zpět,
// Zahodit vrátí stav.
import { expect, test, type Page } from './base.ts';
import type { Model } from '@bim-light/core';
import { model } from './helpers.ts';
import { newSymbol2D } from './panel-helpers.ts';

async function openNewSymbol(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await newSymbol2D(page);
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('drawing-canvas')).toHaveCount(0);
}

/** Klik do plátna okna v mm bloku (převod z data-view plátna). */
async function clickMm(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('editor2d-canvas');
  await expect(canvas).toHaveAttribute('data-view', /"s"/);
  const view = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
    s: number;
    ox: number;
    oy: number;
  };
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + view.ox + x * view.s, box.y + view.oy - y * view.s);
}

const blockItems = (m: Model) => Object.values(m.drafts).filter((d) => d.owner.kind === 'block');

test('standard-rucni-kresleni 2.16: Editor 2D se otevře rovnou přiblížený jako po Home, obraz po otevření neuskočí', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __views: seen });
    new MutationObserver((list) => {
      for (const { target } of list) seen.push((target as HTMLElement).dataset['view'] ?? '');
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-view'] });
  });
  await openNewSymbol(page);
  const canvas = page.getByTestId('editor2d-canvas');
  await expect(canvas).toHaveAttribute('data-view', /"s"/);
  await canvas.focus();
  await page.keyboard.press('Home');
  // Dva snímky: Home se kreslí v nejbližším dalším.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const views = await page.evaluate(() =>
    (window as unknown as { __views: string[] }).__views.filter((v) => v.includes('"s"')),
  );
  expect(views.length).toBeGreaterThan(0);
  expect([...new Set(views)]).toEqual([await canvas.getAttribute('data-view')]);
});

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

test('standard-rucni-kresleni 2.21: v Editoru 2D otevře levý klik na ⋯ u vybrané kóty nabídku, Přepsat text „cca <>“', async ({
  page,
}) => {
  await openNewSymbol(page);
  const dimId = await page.evaluate(() => {
    const h = window.__bim!;
    const blockId = Object.keys(h.model().blocks ?? {}).at(-1)!;
    const line = (x: number) =>
      (
        h.run('draft.create', {
          blockId,
          shape: { kind: 'line', a: { x, y: 0 }, b: { x, y: 30 } },
        }) as string[]
      )[0]!;
    const a = line(10);
    const b = line(40);
    const picks = [
      { point: { x: 10, y: 5 }, id: a },
      { point: { x: 40, y: 5 }, id: b },
    ];
    return (
      h.run('draft.dimension', { blockId, dim: 'linear', picks, at: { x: 25, y: 20 } }) as string[]
    )[0]!;
  });
  await page.keyboard.press('Escape');
  await clickMm(page, 30, 20);
  await expect
    .poll(() => page.evaluate(() => JSON.stringify(window.__bim!.selection().kinds)))
    .toContain(dimId);
  await page.getByTestId('dim-actions').click();
  await page.getByTestId('context-menu').getByText('Přepsat text…').click();
  await page.getByTestId('value-edit').fill('cca <>');
  await page.getByTestId('value-edit').press('Enter');
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const s = window.__bim!.model().drafts[id]?.shape;
        return s?.kind === 'dim' ? (s.text ?? null) : null;
      }, dimId),
    )
    .toBe('cca <>');
});
