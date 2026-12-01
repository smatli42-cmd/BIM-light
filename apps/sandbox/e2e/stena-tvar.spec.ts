// Prohlížečový test tvarů stěny (úkol uživatele 2026-12-01, STAV-steny-tvar): metoda Lichoběžníková nástroje
// Stěna, Geometrie stěny v info boxu vybrané stěny, úchyt tloušťky na rohu šikmého líce.
import { expect, test } from '@playwright/test';
import { clickAt, dragPx, open, px, wall, walls } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test('STAV-steny-tvar / lichoběžník 5: metoda Lichoběžníková nakreslí klín s tloušťkami z info boxu', async ({
  page,
}) => {
  await page.keyboard.press('w');
  await page.getByTestId('method-taper').click();
  await expect(page.getByTestId('method-taper')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('new-taper-start').fill('500');
  await page.getByTestId('new-taper-start').press('Enter');
  await page.getByTestId('new-taper-end').fill('300');
  await page.getByTestId('new-taper-end').press('Enter');
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 0);
  const [w] = await walls(page);
  expect(w?.taper).toEqual({ start: 500, end: 300 });
});

test('STAV-steny-tvar / lichoběžník 6: Geometrie stěny v info boxu a úchyt tloušťky', async ({ page }) => {
  const id = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  await clickAt(page, 2000, 150);
  const start = page.getByTestId('sel-taper-start');
  await expect(start).toHaveValue('300');
  await start.fill('450');
  await start.press('Enter');
  await expect.poll(async () => (await walls(page))[0]?.taper).toEqual({ start: 450, end: 300 });
  // Kosočtverec na konci šikmého líce (4000, 300): tažení na 400 mm.
  await dragPx(page, await px(page, 4000, 300), await px(page, 4000, 400), 'Alt');
  await expect.poll(async () => (await walls(page))[0]?.taper).toEqual({ start: 450, end: 400 });
  await page.getByTestId('taper-remove').click();
  await expect.poll(async () => (await walls(page)).find((x) => x.id === id)?.taper).toBeUndefined();
});
