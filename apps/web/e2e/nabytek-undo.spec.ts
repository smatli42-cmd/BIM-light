// Připomínka uživatele 2026-12-11 (editor 1): „v editoru nefunguje tlačítko zpět, editor při jeho zmáčknutí
// spadne“ – po Zpět zůstal výběr přihrádky, která už neexistuje. Zpět (tlačítko i Ctrl+Z) po každém druhu úpravy.
import { expect, test } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

test('připomínka editor 1: Zpět tlačítkem i Ctrl+Z po dělení, dvířkách, zásuvkách, šabloně a barvě – editor nespadne', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await openFlag(page, '&ukazka=editor-skrine');
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const pick = () => page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.5);
  const acts: (() => Promise<void>)[] = [
    async () => (await pick(), await page.getByTestId('tb-split-rows').click()),
    async () => (await pick(), await page.getByTestId('tb-split-cols').click()),
    async () => (await pick(), await page.getByTestId('tb-door-left').click()),
    async () => (await pick(), await page.getByTestId('tb-drawers').click()),
    async () => (
      await page.getByTestId('tb-template').click(),
      await page.getByTestId('cab-template-chest').click()
    ),
    async () => (await pick(), await page.locator('[data-testid^="tb-paint-ltd"]').first().click()),
  ];
  let i = 0;
  for (const act of acts) {
    await act();
    if (i++ % 2) {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Control+z');
    } else await page.getByTestId('undo').click();
    await expect(main).toBeVisible();
    await expect(page.getByTestId('cab-editor-props')).toBeVisible();
  }
});

test('připomínky editor 6 a 7: malé 3D jde zvětšit do velkého okna (malé zůstane), prostřední tlačítko posune pohled', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await openFlag(page, '&ukazka=editor-skrine');
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  // 7: posun prostředním tlačítkem – kresba se posune (kóty čela jsou v data-dims v souřadnicích plátna).
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const first = async () => (JSON.parse((await main.getAttribute('data-dims')) ?? '[]') as number[][])[0]!;
  const before = await first();
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(box.x + 260, box.y + 240, { steps: 4 });
  await page.mouse.up({ button: 'middle' });
  await expect.poll(async () => Math.round((await first())[0]! - before[0]!)).toBe(60);
  // 6: 3D v malém okně – tažení otáčí a okna neprohodí (2026-12-11 / 4), krátký klik → velké okno 3D.
  const small = page.getByTestId('cab-editor-small-3d');
  await expect(small).toBeVisible();
  const sb = (await small.boundingBox())!;
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 40, sb.y + sb.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(small).toBeVisible();
  await small.click();
  await expect(page.getByTestId('cab-editor-main-3d')).toBeVisible();
  await expect(page.getByTestId('cab-editor-small-front')).toBeVisible();
  await page.getByTestId('cab-3d-open').check();
  await page.getByTestId('cab-editor-small-front').click();
  await expect(page.getByTestId('cab-editor-small-3d')).toBeVisible();
});
