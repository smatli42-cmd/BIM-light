// Připomínky uživatele k náhledu A1 (2026-12-15): klik na čáru kóty ji vybere a Delete smaže (4), druhý klik
// na nástroj a Esc ho vypnou i s fokusem mimo plátno (5), nabídka „Vyberte dílec“ se vejde do okna (6),
// číslo kóty šířky otvoru jde přepsat rovnou (2).
import { expect, test } from './base.ts';
import { label, open } from './atyp-a1-helpers.ts';
import { setRow } from './nabytek-helpers.ts';

const P = 'připomínka uživatele A1 2026-12-15';

test(`${P} / 4: klik na kótovací čáru kótu vybere, Delete ji smaže`, async ({ page }) => {
  const { id, boards } = await open(page);
  const dims = () =>
    page.evaluate(
      (cid) => (window.__bim!.query('cabinet.dims', { cabinetId: cid }) as { dims: unknown[] }).dims.length,
      id,
    );
  const n = await dims();
  const bar = (await boards()).find((b) => b.gen?.startsWith('bar:'))!;
  const left = (await boards()).filter((b) => b.orientation === 'side').sort((a, b) => a.x - b.x)[0]!;
  const at = await label(page, Math.round(bar.x - left.x - left.thickness));
  // Číslo leží nad kótovací čarou: klik na čáru vedle čísla.
  await page.mouse.click(at.x + 40, at.y + 8);
  await expect(page.getByTestId('cab-dim-move')).toHaveCount(0);
  await page.keyboard.press('Delete');
  await expect.poll(dims).toBe(n - 1);
});

test(`${P} / 5: Kóta zůstane zapnutá, Esc s fokusem v panelu i druhý klik ji vypne`, async ({ page }) => {
  await open(page);
  await setRow(page, 'vykres');
  const dim = page.getByTestId('cm-page').getByTestId('cm-fn-kota');
  await expect(dim).toHaveAttribute('aria-pressed', 'false');
  await dim.click();
  await expect(dim).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dim).toHaveAttribute('aria-pressed', 'false');
  await dim.click();
  await expect(dim).toHaveAttribute('aria-pressed', 'true');
  await dim.click();
  await expect(dim).toHaveAttribute('aria-pressed', 'false');
});

test(`${P} / 6: nabídka „Vyberte dílec“ leží celá v okně editoru`, async ({ page }) => {
  const { main, boards } = await open(page);
  const bar = (await boards()).find((b) => b.gen?.startsWith('bar:'))!;
  const left = (await boards()).filter((b) => b.orientation === 'side').sort((a, b) => a.x - b.x)[0]!;
  const value = Math.round(bar.x - left.x - left.thickness);
  const win = page.getByTestId('window').filter({ has: main });
  const w = (await win.boundingBox())!;
  const v = (await main.boundingBox())!;
  // Přiblížení kolečkem u levého okraje odsune číslo kóty k pravému okraji okna.
  let at = await label(page, value);
  for (let i = 0; i < 12 && at.x < v.x + v.width - 50; i++) {
    await page.mouse.move(v.x + 32, at.y);
    await page.mouse.wheel(0, -200);
    await expect.poll(async () => (await label(page, value).catch(() => at)).x).not.toBe(at.x);
    at = await label(page, value);
  }
  expect(at.x).toBeGreaterThan(v.x + v.width - 50);
  expect(at.x).toBeLessThan(v.x + v.width);
  await page.mouse.click(at.x, at.y);
  const menu = page.getByTestId('cab-dim-move');
  await expect(menu).toBeVisible();
  const m = (await menu.boundingBox())!;
  expect(m.x).toBeGreaterThanOrEqual(w.x);
  expect(m.x + m.width).toBeLessThanOrEqual(w.x + w.width);
  expect(m.y + m.height).toBeLessThanOrEqual(w.y + w.height);
});

test(`${P} / výběr ve 3D: klik ve velkém 3D vybere dílec, Delete ho smaže; tažení jen otáčí`, async ({
  page,
}) => {
  const { boards } = await open(page);
  await page.getByTestId('cab-editor-small-3d').click();
  const big = page.getByTestId('cab-editor-main-3d');
  await expect(big).toBeVisible();
  const b = (await big.boundingBox())!;
  const n = (await boards()).length;
  // Tažení otáčí a nic nevybere: Delete nic nesmaže.
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('Delete');
  expect((await boards()).length).toBe(n);
  // Krátký klik na skříň vybere dílec pod kurzorem.
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await boards()).length).toBe(n - 1);
});
