// Štítky s označením v kresbách editoru sestavy a skříně: text leží celý ve svém štítku a uprostřed (připomínka
// koordinátora 2026-12-27: označení A11.1 přetékalo ze štítku a u vybraného kusu nebyl konec vidět).
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const N = 'připomínka 2026-12-27 / štítky kusů';

/** Štítky (obdélník a text v jedné skupině) kreslicích ploch: text a o kolik vybočuje ze středu a z kraje. */
const tags = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<SVGGElement>('.cab-stage-row svg g')].flatMap((g) => {
      const kids = [...g.children];
      const [rect, text] = ['rect', 'text'].map((t) => kids.filter((k) => k.tagName === t));
      if (rect?.length !== 1 || text?.length !== 1) return [];
      const [r, t] = [rect[0]!.getBoundingClientRect(), text[0]!.getBoundingClientRect()];
      if (!r.width || !t.width) return [];
      return [
        {
          text: text[0]!.textContent,
          off: Math.abs((r.left + r.right) / 2 - (t.left + t.right) / 2),
          over: Math.max(r.left - t.left, t.right - r.right),
        },
      ];
    }),
  );

async function centred(page: Page) {
  const list = await tags(page);
  for (const t of list) {
    expect(t.off, `${t.text} je uprostřed`).toBeLessThan(1.5);
    expect(t.over, `${t.text} nepřetéká`).toBeLessThanOrEqual(0);
  }
  return list.length;
}

test(`${N}: označení je uprostřed štítku v čele i ostatních pohledech, i u vybraného kusu`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=linka');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 550));
  await clickAt(page, 2200, 3500);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.locator('.asm-tag').first()).toBeVisible();
  expect(await centred(page)).toBeGreaterThan(2);
  await page.getByTestId('cm-group-kusy').click();
  await page.locator('[data-testid^="asm-row-"]').first().click();
  await expect(page.locator('.asm-tag .on').first()).toBeVisible();
  expect(await centred(page)).toBeGreaterThan(2);
  if (process.env.SNIMKY) await page.screenshot({ path: `${process.env.SNIMKY}/stitky.png` });
  const thumbs = await page.locator('.cab-thumb-name').count();
  for (let i = 0; i < thumbs; i++) {
    await page.locator('.cab-thumb-name').nth(i).click({ force: true });
    await centred(page);
  }
  await page.locator('[data-testid^="asm-row-"]').first().dblclick();
  await centred(page);
});
