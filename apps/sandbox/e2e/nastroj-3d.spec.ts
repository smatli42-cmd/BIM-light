// Prohlížečové testy: nástroj, který ve 3D nejde (připomínka uživatele 2026-12-01: „jsem v nástroji Stěna,
// přepnu se do 3D, kliknu na desku – vybere se, ale jsem pořád ve Stěně a info box desku neukáže“).
// Standard Revitu: nástroj, který v pohledu nejde, se v něm nedá použít; návrat do půdorysu vrátí nástroj
// (Archicad pamatuje nástroj po okně). Rozhodl Code v docs/STAV-3d.md.
import { expect, test } from '@playwright/test';
import type { Element } from '@bim-light/core';
import { model } from './helpers.ts';

const tool = (page: import('@playwright/test').Page) => page.evaluate(() => window.__bim!.tool());

test('nástroj ve 3D: Stěna → 3D → klik na desku = nástroj Výběr, info box ukáže desku; půdorys vrátí Stěnu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-wall').click();
  expect(await tool(page)).toBe('wall');
  await page.keyboard.press('Shift+F4');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const els = Object.values((await model(page)).elements as unknown as Record<string, Element>);
  const ids = els.filter((e) => e.category === 'slab').map((e) => e.id);
  const [slab, at] = await page.evaluate((list) => {
    for (const id of list) {
      const p = window.__bim3d!.hitOf(id);
      if (p) return [id, p] as const;
    }
    throw new Error('žádná deska není ve 3D vidět');
  }, ids);
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().slabs)).toEqual([slab]);
  expect(await tool(page)).toBe('select');
  await expect(page.getByTestId('sel-slabs')).toHaveText('Vybrané desky (1)');
  // Ve 3D jsou nástroje, které tam nejdou, zašedlé; klávesa W nástroj nezapne.
  await expect(page.getByTestId('tool-wall')).toBeDisabled();
  await expect(page.getByTestId('tool-wall')).toHaveAttribute('title', /ve 3D zatím nejde/);
  await expect(page.getByTestId('tool-beam')).toBeEnabled();
  await page.keyboard.press('w');
  expect(await tool(page)).toBe('select');
  await expect(page.getByTestId('canvas-3d')).toHaveCSS('cursor', 'default');
  // Návrat do půdorysu (klik do jeho okna) vrátí nástroj, který tam byl.
  await page.getByTestId('drawing-canvas').click({ position: { x: 40, y: 40 } });
  await expect.poll(() => tool(page)).toBe('wall');
  await expect(page.getByTestId('tool-wall')).toBeEnabled();
  await page.keyboard.press('Escape');
});
