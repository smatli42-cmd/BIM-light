// Prohlížečové testy 2D kresby (základ 22, docs/STAV-kresba-2d.md): nástroje Čára, Řetězová čára, Kružnice,
// Šrafa; výběr čáry, info box (pero), úchyt, Prodloužit k jiné čáře, scéna ?ukazka=kresba-2d.
import { expect, test, type Page } from '@playwright/test';
import type { DraftItem } from '@bim-light/core';
import { clickAt, model, moveTo, open } from './helpers.ts';

const drafts = async (page: Page): Promise<DraftItem[]> =>
  Object.values((await model(page)).drafts) as DraftItem[];

const line = (page: Page, a: { x: number; y: number }, b: { x: number; y: number }) =>
  page.evaluate(
    ([a1, b1]) => {
      const h = window.__bim!;
      return h.run('draft.create', { storeyId: h.storeyId(), shape: { kind: 'line', a: a1, b: b1 } });
    },
    [a, b] as const,
  );

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('základ 22 / 2D kresba', () => {
  test('Čára (Shift+L): dva kliky = čára s perem 1; nástroj zůstává', async ({ page }) => {
    await page.keyboard.press('Shift+L');
    await expect(page.getByTestId('tool-draftLine')).toHaveAttribute('aria-pressed', 'true');
    await clickAt(page, 0, 0);
    await clickAt(page, 3000, 0);
    const [d] = await drafts(page);
    expect(d?.shape).toEqual({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 3000, y: 0 } });
    expect(d?.pen).toBe(1);
    await expect(page.getByTestId('tool-draftLine')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Řetězová čára (Shift+P): nabídka úseku po prvním kliku, klik na první bod uzavře', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+P');
    await clickAt(page, 0, 1000);
    await expect(page.getByTestId('segment-menu')).toBeVisible();
    await clickAt(page, 2000, 1000);
    await clickAt(page, 2000, 2000);
    await clickAt(page, 0, 1000);
    const [d] = await drafts(page);
    expect(d?.shape.kind).toBe('polyline');
    if (d?.shape.kind !== 'polyline') return;
    expect(d.shape.path.closed).toBe(true);
    expect(d.shape.path.points).toHaveLength(3);
  });

  test('Kružnice (Shift+K) středem a poloměrem; Šrafa (Shift+H) mnohoúhelníkem, Enter uzavře', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+K');
    await clickAt(page, 5000, 0);
    await clickAt(page, 5000, 1000);
    await page.keyboard.press('Shift+H');
    await expect(page.getByTestId('draft-default-hatch')).toBeVisible();
    await clickAt(page, 0, -3000);
    await clickAt(page, 3000, -3000);
    await clickAt(page, 3000, -1000);
    await page.keyboard.press('Enter');
    const all = await drafts(page);
    const circle = all.find((d) => d.shape.kind === 'circle');
    expect(circle?.shape.kind === 'circle' && circle.shape.radius).toBe(1000);
    const hatch = all.find((d) => d.shape.kind === 'hatch');
    expect(hatch?.shape.kind === 'hatch' && hatch.shape.boundary.points.length).toBe(3);
  });

  test('Výběr: klik na čáru, pero v info boxu, úchyt konce, Del smaže', async ({ page }) => {
    const [id] = await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await clickAt(page, 1500, 20);
    await page.getByTestId('draft-pen').selectOption('3');
    expect((await model(page)).drafts[id!]?.pen).toBe(3);
    // Úchyt konce: táhnout ze 3000 na 4000.
    await moveTo(page, 3000, 0);
    await page.mouse.down();
    await moveTo(page, 4000, 0, 6);
    await page.mouse.up();
    const d = (await model(page)).drafts[id!];
    expect(d?.shape.kind === 'line' && d.shape.b.x).toBe(4000);
    await page.keyboard.press('Delete');
    expect(await drafts(page)).toEqual([]);
  });

  test('Prodloužit (Shift+E): 2D čára dojde k jiné čáře', async ({ page }) => {
    const [id] = await line(page, { x: 0, y: -2000 }, { x: 1000, y: -2000 });
    await line(page, { x: 3000, y: -3000 }, { x: 3000, y: -1000 });
    await page.keyboard.press('Shift+E');
    await clickAt(page, 900, -2000);
    const d = (await model(page)).drafts[id!];
    expect(d?.shape.kind === 'line' && d.shape.b.x).toBeCloseTo(3000, 3);
  });

  test('scéna ?ukazka=kresba-2d: kresba v půdorysu i v Řezu A', async ({ page }) => {
    await page.goto('./?ukazka=kresba-2d');
    await page.waitForFunction(() => !!window.__bim);
    const all = await drafts(page);
    expect(all.filter((d) => d.owner.kind === 'storey').length).toBeGreaterThan(8);
    expect(all.filter((d) => d.owner.kind === 'section').length).toBe(2);
  });
});

/** Bod výkresu řezu (u, z v mm) na stránce. */
async function sectionAt(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

test('Rozhodl Code 1: Čára v okně řezu patří řezu (v půdorysu není)', async ({ page }) => {
  await page.goto('./?ukazka=kresba-2d');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-draftLine').click();
  for (const [u, z] of [
    [0, 4000],
    [2500, 4000],
  ] as const) {
    const p = await sectionAt(page, u, z);
    await page.mouse.move(p.x, p.y, { steps: 2 });
    await page.mouse.down();
    await page.mouse.up();
  }
  await expect
    .poll(async () => (await drafts(page)).filter((d) => d.owner.kind === 'section').length)
    .toBe(3);
});
