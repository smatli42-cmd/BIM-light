// Zkouška nanečisto před vydáním pracovní verze (2026-12-28): co zdrželo prvního uživatele při běžné práci.
import type { Vec2 } from '@bim-light/core';
import { expect, test } from './base.ts';
import { clickAt, model, moveTo, open, px, room } from './helpers.ts';
import { openNew } from './nabytek-helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'zkouška 2026-12-28';

test(`${T}: skříň vložená u rohu místnosti dosedne na líc boční stěny`, async ({ page }) => {
  await open(page);
  await room(page);
  await openNew(page);
  await page.getByText('S dvířky', { exact: true }).first().click();
  await page.getByTestId('cm-new-width').fill('1200');
  await page.keyboard.press('Tab');
  await page.getByTestId('cm-new-again').check();
  const starts = Object.values((await model(page)).elements).map((w) => (w.path as { start: Vec2 }).start);
  const x0 = Math.min(...starts.map((p) => p.x));
  const y1 = Math.max(...starts.map((p) => p.y));
  await clickAt(page, x0 + 450, y1 - 350);
  await expect.poll(async () => Object.keys((await model(page)).cabinets).length).toBe(1);
  const c = Object.values((await model(page)).cabinets)[0]!;
  expect(c.position.x).toBeGreaterThanOrEqual(x0);
});

test(`${T}: karta prvku po dvojkliku do editoru nezůstane viset v dalších oknech`, async ({ page }) => {
  await page.goto('./?ukazka=vykres-linky');
  await page.waitForFunction(() => !!window.__bim);
  const c = await page.evaluate(() => {
    const m = window.__bim!.model();
    const k = Object.values(m.cabinets)[0]!;
    window.__bim!.setView(0.1, 300, 500);
    return k.position;
  });
  await moveTo(page, c.x + 200, c.y + 200);
  await expect(page.getByTestId('hover-card')).toBeVisible({ timeout: 3000 });
  const at = await px(page, c.x + 200, c.y + 200);
  await page.mouse.dblclick(at.x, at.y);
  await expect(page.getByTestId('cab-palette')).toBeVisible();
  await openSection(page, 'contents');
  await page.getByTestId('open-section-Jižní').dblclick();
  await expect(page.getByTestId('section-canvas')).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByTestId('hover-card')).toHaveCount(0);
});

test(`${T}: hlavní tlačítko exportu v panelu Obsah má čitelný text`, async ({ page }) => {
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await openSection(page, 'contents');
  await page.getByTestId('ct-export').click();
  const css = await page.getByTestId('pdf-run').evaluate((e) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--accent-ink)';
    e.append(probe);
    return [getComputedStyle(e).color, getComputedStyle(probe).color];
  });
  expect(css[0]).toBe(css[1]);
});
