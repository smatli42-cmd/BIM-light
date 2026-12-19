// Prohlížečové testy úchopů F3 (standard ručního kreslení 2.19, STAV-editor-2d ED 45–48):
// nabídka ▾ u F3 levým klikem, vypnutý Střed se nenabízí, jednorázová zkratka MID v příkazovém řádku platí pro
// jeden bod, nastavení se pamatuje; v liště půdorysu jedno Přesunout / Kopírovat / Zrcadlit.
import { expect, test, type Page } from './base.ts';
import type { Model } from '@bim-light/core';
import { model } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

const T = 'standard ručního kreslení 2.19 / úchopy F3';

async function openNewSymbol(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./');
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
  // 11 druhů úchopu; „Přichytávat k mřížce“ je pod nimi zvlášť (revize rozhraní R5).
  await expect(
    page
      .getByTestId('editor2d-osnap-menu')
      .locator('[role=menuitemcheckbox][data-testid^="editor2d-osnap-"]'),
  ).toHaveCount(11);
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
  await page.goto('./?ukazka=osnap');
  await page.waitForFunction(() => !!window.__bim);
  // Řádek příkazů (revize rozhraní R4): jedno Přesunout / Kopírovat / Zrcadlit, bez 2D dvojníků.
  for (const t of ['move', 'copy', 'mirror']) await expect(page.getByTestId(`cmd-${t}`)).toBeVisible();
  for (const t of ['draftMove', 'draftCopy', 'draftMirror'])
    await expect(page.getByTestId(`cmd-${t}`)).toHaveCount(0);
  await expect(page.getByTestId('cmd-draftOffset')).toBeVisible();
});

test('připomínka uživatele 2026-12-16 / paleta: okno 1080 px se nemusí rolovat; Kreslit 2D jedním tlačítkem', async ({
  page,
}) => {
  // Okno 1920 × 1080 bez lišt prohlížeče ≈ 950 px výšky stránky.
  await page.setViewportSize({ width: 1920, height: 950 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  const pal = page.getByTestId('palette');
  const fits = () => pal.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
  expect(await fits()).toBe(true);
  // Paleta C (R3): v nižším okně se Kreslit 2D sbalí do rodin nebo jednoho tlačítka, nástroje jsou v nabídce.
  for (const t of ['draftEllipse', 'draftHatchPick'])
    await expect(pal.getByTestId(`tool-${t}`)).toHaveCount(0);
  await palTool(page, 'draftEllipse');
  await expect.poll(() => page.evaluate(() => window.__bim!.tool())).toBe('draftEllipse');
  await expect(pal.locator('[aria-pressed="true"][title*="Elipsa"]')).toHaveCount(1);
  // Okno 1920 × 1200 (≈ 1070 px stránky) i notebook 1280 × 720: pořád bez rolování.
  for (const height of [1070, 720]) {
    await page.setViewportSize({ width: 1920, height });
    // Po změně okna se paleta přeskládá až po překreslení – počkat, ne číst hned.
    await expect.poll(fits).toBe(true);
  }
});

test('navrh-editor-2d-2 / 4.2: Oříznout (TR) v Editoru 2D – klik na kus čáry za průsečíkem ho odřízne', async ({
  page,
}) => {
  await openNewSymbol(page);
  await expect(page.getByTestId('editor2d-tool-draftTrim')).toBeVisible();
  await expect(page.getByTestId('editor2d-tool-draftExtend')).toBeVisible();
  await page.getByTestId('editor2d-tool-draftLine').click();
  await click(page, 0, 0, true);
  await click(page, 20, 0, true);
  await page.keyboard.press('Escape');
  await page.getByTestId('editor2d-tool-draftLine').click();
  await click(page, 10, -10, true);
  await click(page, 10, 10, true);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(async () => lines(await model(page)).length).toBe(2);
  await page.getByTestId('editor2d-canvas').focus();
  await page.keyboard.type('tr');
  await page.keyboard.press('Enter');
  await click(page, 16, 0);
  await expect
    .poll(async () => Math.max(...lines(await model(page)).map((l) => Math.max(l.a.x, l.b.x))))
    .toBeLessThan(11);
});
