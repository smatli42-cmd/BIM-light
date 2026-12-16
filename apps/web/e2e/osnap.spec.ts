// Prohlížečové testy úchopů F3 (standard ručního kreslení 2.19, STAV-editor-2d ED 45–48, přepínač osnap):
// nabídka ▾ u F3 levým klikem, vypnutý Střed se nenabízí, jednorázová zkratka MID v příkazovém řádku platí pro
// jeden bod, nastavení se pamatuje; v liště půdorysu jedno Přesunout / Kopírovat / Zrcadlit.
import { expect, test, type Page } from './base.ts';
import type { Model } from '@bim-light/core';
import { model } from './helpers.ts';

const T = 'standard ručního kreslení 2.19 / úchopy F3';

async function openNewSymbol(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=osnap');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-library2d').click();
  await page.getByTestId('library2d-new').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
}

async function mm(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('editor2d-canvas');
  const v = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
    s: number;
    ox: number;
    oy: number;
  };
  const box = (await canvas.boundingBox())!;
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

async function click(page: Page, x: number, y: number, alt = false) {
  const p = await mm(page, x, y);
  await page.mouse.move(p.x - 3, p.y - 3);
  await page.mouse.move(p.x, p.y);
  if (alt) await page.keyboard.down('Alt');
  await page.mouse.down();
  await page.mouse.up();
  if (alt) await page.keyboard.up('Alt');
}

const lines = (m: Model) =>
  Object.values(m.drafts).flatMap((d) =>
    d.owner.kind === 'block' && d.shape.kind === 'line' ? [d.shape] : [],
  );

async function lineFrom(page: Page, x: number, y: number, override?: string) {
  await page.getByTestId('editor2d-tool-draftLine').click();
  await page.getByTestId('editor2d-canvas').focus();
  if (override) {
    await page.keyboard.type(override);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('editor2d-cmd-log')).toContainText(`${override.toUpperCase()} → jen`);
  }
  const n = lines(await model(page)).length;
  await click(page, x, y);
  await click(page, x, y + 10, true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => lines(await model(page)).length).toBe(n + 1);
  return lines(await model(page))[n]!;
}

test(`${T}: ▾ u F3 otevře seznam; vypnutý Střed se nenabízí, MID ho vrátí na jeden bod; pamatuje se`, async ({
  page,
}) => {
  await openNewSymbol(page);
  await page.getByTestId('editor2d-tool-draftLine').click();
  await click(page, 0, 0, true);
  await click(page, 20, 0, true);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.getByTestId('editor2d-osnap').click();
  const mid = page.getByTestId('editor2d-osnap-midpoint');
  await expect(mid).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('editor2d-osnap-menu').getByRole('menuitemcheckbox')).toHaveCount(11);
  await mid.click();
  await expect(mid).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('editor2d-osnap-menu')).toHaveCount(0);

  // Střed první čáry (body s Alt jsou surové, proto ne přesně 0;0 – 20;0).
  const first = lines(await model(page))[0]!;
  const m = { x: (first.a.x + first.b.x) / 2, y: (first.a.y + first.b.y) / 2 };
  // Bez středu: bod padne na čáru (nejbližší), ne do středu.
  const free = await lineFrom(page, 10.6, 0.3);
  expect(Math.abs(free.a.x - m.x)).toBeGreaterThan(0.2);
  // MID jen pro tento bod: start přesně ve středu i se Středem vypnutým.
  const once = await lineFrom(page, 10.6, 0.3, 'mid');
  expect(once.a.x).toBeCloseTo(m.x, 6);
  expect(once.a.y).toBeCloseTo(m.y, 6);
  // Další bod už podle nastavení: zase bez středu.
  const after = await lineFrom(page, 10.6, 0.3);
  expect(Math.abs(after.a.x - m.x)).toBeGreaterThan(0.2);

  const stored = await page.evaluate(() => localStorage.getItem('bim-light.osnap') ?? '');
  expect(stored).not.toContain('midpoint');
  expect(stored).toContain('endpoint');
});

test(`${T} / ED 46: v liště půdorysu jedno Přesunout / Kopírovat / Zrcadlit pro celý výběr`, async ({
  page,
}) => {
  await page.goto('./?flags=osnap&ukazka=osnap');
  await page.waitForFunction(() => !!window.__bim);
  for (const t of ['move', 'copy', 'mirror']) await expect(page.getByTestId(`tool-${t}`)).toBeVisible();
  for (const t of ['draftMove', 'draftCopy', 'draftMirror'])
    await expect(page.getByTestId(`tool-${t}`)).toHaveCount(0);
  await expect(page.getByTestId('tool-draftOffset')).toBeVisible();
});
