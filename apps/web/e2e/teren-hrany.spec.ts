// Prohlížečové testy terénních hran (navrh-teren, etapa T2; maketa DX3): záložka Hrany v průvodci zaměřením, konec
// hrany bez výšky, zrcadlený výkres a hrany v info boxu. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { fakeNet } from './teren-helpers.ts';

const OUT = process.env['SNIMKY'];
/** Snímek pro tabulku maketa × program; v CI se nedělá. */
const shot = async (page: Page, name: string) => {
  if (!OUT) return;
  await page.mouse.move(700, 60);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};

/** Info box terénu v ukázce a z něj průvodce se zkušebním výkresem. */
async function openFile(page: Page, file: number) {
  await fakeNet(page, { down: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=teren-hrany');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('terrain-source-more').first().click();
  await page.getByTestId('survey-reload').click();
  await page.getByTestId('survey-sample').nth(file).click();
}
const row = (page: Page, name: string) => page.getByTestId('edge-row').filter({ hasText: name });

test('navrh-teren T2 2 / maketa DX3: konec paty svahu bez výšky čeká a rozhodne se jedním stiskem', async ({
  page,
}) => {
  await openFile(page, 0);
  await expect(page.getByTestId('survey-tab-edges')).toContainText('1');
  await page.getByTestId('survey-tab-edges').click();
  await expect(page.getByTestId('edge-row')).toHaveCount(4);
  await expect(row(page, 'Pata svahu')).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, 'Pata svahu')).toContainText('9 vrcholů, 4 body');
  await expect(page.getByTestId('edge-profile')).toContainText('bez výšky');
  await page.getByTestId('edge-end-cut').click();
  await expect(page.getByText('Hrana skončí u posledního bodu')).toBeVisible();
  await shot(page, 'DX3');
  await page.getByTestId('edge-end-write').click();
  await page.getByTestId('survey-write').fill('251,30');
  await page.getByTestId('survey-write-ok').click();
  await expect(page.getByTestId('edge-profile')).not.toContainText('bez výšky');
  await expect(page.getByTestId('edge-profile')).toContainText('251,30');
  await row(page, 'Zídka u terasy').click();
  await expect(page.getByTestId('edge-kind')).toHaveValue('wall');
  await shot(page, 'DX3-zidka');
  await row(page, 'Horní hrana svahu').click();
  await expect(page.getByTestId('edge-verdict')).toHaveText('V pořádku');
  await shot(page, 'DX3-horni');
});

test('navrh-teren T2 2: v nízkém okně se seznam hran posouvá, řádky se nemačkají', async ({ page }) => {
  await openFile(page, 0);
  await page.getByTestId('survey-tab-edges').click();
  const cut = () =>
    page
      .getByTestId('edge-row')
      .evaluateAll((l) => l.filter((r) => r.scrollHeight > r.clientHeight + 1).length);
  const list = page.getByTestId('edge-row').first().locator('..');
  await page.setViewportSize({ width: 1366, height: 420 });
  await expect.poll(() => list.evaluate((l) => l.scrollHeight > l.clientHeight)).toBe(true);
  expect(await cut()).toBe(0);
});

test('navrh-teren T2 6: zrcadlený výkres program pozná, srovná a hrany v něm najde', async ({ page }) => {
  await openFile(page, 1);
  await expect(page.getByTestId('survey-mirrored')).toBeVisible();
  await page.getByTestId('survey-tab-edges').click();
  await expect(row(page, 'Pata svahu')).toContainText('4 body');
  await shot(page, 'DX3-zrcadlene');
});

test('navrh-teren T2 2, 4: v info boxu se hrana změní příkazem a jde vrátit Zpět', async ({ page }) => {
  await fakeNet(page, { down: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=teren-hrany');
  await page.getByTestId('tool-terrain').click();
  await page.getByTestId('ib-group-ter-hrany-head').click();
  await expect(page.getByTestId('ib-group-ter-hrany')).toContainText('4 hrany, 1 bez výšky');
  await row(page, 'Pata svahu').click();
  await page.getByTestId('edge-end-around').click();
  await expect(page.getByTestId('ib-group-ter-hrany')).not.toContainText('bez výšky');
  await shot(page, 'info-hrany');
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('ib-group-ter-hrany')).toContainText('1 bez výšky');
});
