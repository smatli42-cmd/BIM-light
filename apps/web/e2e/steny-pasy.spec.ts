// Výškové pásy a zakončení vrstev stěny v Editoru typů (docs/editor-typu-skladby.md, scéna steny-pasy).
import { expect, test, type Page } from './base.ts';
import { openTypeEditor } from './panel-helpers.ts';

const DOC = 'editor-typu-skladby / pásy';
const NAME = 'Obvodová se soklem 300';
const id = (page: Page, testid: string) => page.getByTestId(testid);
const type = (page: Page) =>
  page.evaluate((name) => {
    const t = Object.values(window.__bim!.model().wallTypes).find((x) => x.name === name)!;
    return {
      heights: t.bands.map((b) => b.height),
      offset: t.bands[0]?.offset ?? 0,
      ends: t.wrapEnds ?? 'both',
    };
  }, NAME);

async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=steny-pasy');
  await page.waitForFunction(() => !!window.__bim);
  await openTypeEditor(page);
  await id(page, 'type-kind-walls').click();
  await page.locator('[data-testid^="window-type-S"]').filter({ hasText: NAME }).click();
}

test(`${DOC} 1: pás jde vybrat, změnit, přidat, rozdělit a smazat; Zpět vrací po kroku`, async ({ page }) => {
  await open(page);
  await id(page, 'fp-sec-bands-head').click();
  await expect(id(page, 'fp-sec-bands-sum')).toHaveText('2 pásy: sokl 300 · hlavní');
  await id(page, 'band-no-1').click();
  await id(page, 'tl-band-1').fill('500');
  await id(page, 'tl-band-1').press('Enter');
  await id(page, 'tl-recess').fill('30');
  await id(page, 'tl-recess').press('Enter');
  await expect.poll(async () => (await type(page)).heights).toEqual([500, null]);
  expect((await type(page)).offset).toBe(0);
  await expect(page.locator('.ts-stage')).toContainText('přechod pásů, zvětšeno');
  await id(page, 'band-add').click();
  await expect.poll(async () => (await type(page)).heights).toEqual([500, 300, null]);
  await id(page, 'band-no-1').click();
  await id(page, 'band-split').click();
  await expect.poll(async () => (await type(page)).heights).toEqual([250, 250, 300, null]);
  await id(page, 'band-remove').click();
  await expect.poll(async () => (await type(page)).heights).toHaveLength(3);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await type(page)).heights).toEqual([250, 250, 300, null]);
});

test(`${DOC} 1: Skladba přepíná pásy a ukazuje vrstvy vybraného`, async ({ page }) => {
  await open(page);
  await expect(id(page, 'layer-total')).toContainText('480');
  await id(page, 'wall-band').getByText('Sokl', { exact: true }).click();
  await expect(id(page, 'layer-total')).toContainText('460');
});

test(`${DOC} 5: zakončení volného konce se mění dlaždicí`, async ({ page }) => {
  await open(page);
  await id(page, 'fp-sec-ends-head').click();
  await id(page, 'wrap-ends-exterior').click();
  await expect.poll(async () => (await type(page)).ends).toBe('exterior');
  await expect(id(page, 'fp-sec-ends-sum')).toHaveText('u otvorů obě · na konci vnější');
});
