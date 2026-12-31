// Prohlížečový test: nástroj Skrýt čáru (docs/STAV-skryt-caru.md) – klik na pohledu, štítek se seznamem, vrácení
// po jedné i všech, bez přepínače nástroj v liště není. Snímky: SNIMKY=<složka>.
import { expect, test, type Page } from './base.ts';

const T = 'STAV-skryt-caru';

async function start(page: Page, query: string) {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto(`./?${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

async function at(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function openSection(page: Page, name: string) {
  const id = await page.evaluate(
    (n) => Object.values(window.__bim!.model().sections).find((s) => s.name === n)!.id,
    name,
  );
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-section-${name}`).click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  return id;
}

async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

const count = (page: Page, id: string) =>
  page.evaluate((x) => (window.__bim!.model().sections[x]!.hiddenLines ?? []).length, id);

test(`${T} 1, 3, 7: klik na čáru mezi podlažími ji na pohledu skryje, štítek ji ukáže a vrátí`, async ({
  page,
}) => {
  await start(page, 'ukazka=skryt-caru');
  const id = await openSection(page, 'Východní');
  await shot(page, '1-pred');
  await page.getByTestId('cmd-hideLine').click();
  const p = await at(page, 6000, 3000);
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await shot(page, '2-nahled');
  await page.mouse.click(p.x, p.y);
  expect(await count(page, id)).toBe(1);
  await expect(page.getByTestId('hide-line-info')).toContainText('6,60 m');
  await page.mouse.move(p.x, p.y - 150, { steps: 3 });
  await shot(page, '3-skryta-s-nastrojem');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hidden-lines-count')).toHaveText('Skryté čáry: 1');
  await page.getByTestId('infobox').hover({ position: { x: 5, y: 5 } });
  await shot(page, '4-po');
  await page.getByTestId('hidden-lines-show').click();
  await page.getByTestId('hidden-lines-count').click();
  await expect(page.getByTestId('hidden-line-item')).toHaveCount(1);
  await shot(page, '5-stitek');
  await page.getByTestId('hidden-line-back').click();
  expect(await count(page, id)).toBe(0);
  await expect(page.getByTestId('hidden-lines')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  expect(await count(page, id)).toBe(1);
});

test(`${T} 14, 15: nástroj je v liště, na užším okně pod třemi tečkami; štítek ukáže skryté čáry výkresu`, async ({
  page,
}) => {
  await start(page, 'ukazka=skryt-caru');
  await openSection(page, 'Jižní');
  await expect(page.getByTestId('hidden-lines-count')).toHaveText('Skryté čáry: 1');
  await expect(page.getByTestId('cmd-hideLine')).toBeVisible();
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 1000, height: size.height });
  await expect(page.getByTestId('cmd-hideLine')).toHaveCount(0);
  await page.getByTestId('cmd-more').click();
  await page.getByText('Skrýt čáru', { exact: true }).click();
  await expect(page.getByTestId('hide-line-info')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.setViewportSize(size);
  // Výkres má oba pohledy: Jižní bez čáry mezi podlažími, Východní s ní.
  await page.getByTestId('ct-sheets').click();
  await page.locator('[data-testid^="sheet-row-"]').first().dblclick();
  await expect(page.getByTestId('sheet-export-pdf')).toBeVisible();
  await shot(page, '6-vykres');
});
