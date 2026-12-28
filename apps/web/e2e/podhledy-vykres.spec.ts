// Podhledy P6 (docs/navrh-podhledy.md, předloha obr-vykres.png): výkres na list jedním tlačítkem v pohledu na strop.
import { expect, test } from './base.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

test('navrh-podhledy P6: výkres jedním klikem v pohledu na strop, druhý klik otevře týž list, Zpět ho odebere', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy-vykres');
  await page.waitForFunction(() => !!window.__bim);
  const sheets = () => page.evaluate(() => Object.keys(window.__bim!.model().sheets).length);
  const ceilingView = page.getByRole('button', { name: /^Podhledy 1\.NP 1:50/ });
  await expect(page.getByTestId('ceiling-sheet')).toHaveCount(0);
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy', exact: true }).click();
  await ceilingView.click();
  await panelClosed(page);
  await page.getByTestId('ceiling-sheet').click();
  await expect.poll(sheets).toBe(1);
  await expect(page.locator('.view-label').first()).toContainText('Výkres · 01');
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy', exact: true }).click();
  await ceilingView.click();
  await page.getByTestId('ceiling-sheet').click();
  await expect(page.locator('.view-label').first()).toContainText('Výkres · 01');
  expect(await sheets()).toBe(1);
  await page.getByTestId('undo').click();
  await expect.poll(sheets).toBe(0);
});
