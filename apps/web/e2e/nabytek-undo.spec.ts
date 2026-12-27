// Připomínka uživatele 2026-12-11 (editor 1): „v editoru nefunguje tlačítko zpět, editor při jeho zmáčknutí
// spadne“ – po Zpět zůstal výběr přihrádky, která už neexistuje. Zpět (tlačítko i Ctrl+Z) po každém druhu úpravy.
import { expect, test } from './base.ts';
import { addGroup, expand, openFlag, placeFn } from './nabytek-helpers.ts';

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
  /** Zruší výběr, panel se vrátí na celý přehled. */
  const clear = async () => {
    const drop = page.getByTestId('cm-unpick');
    if (await drop.isVisible()) await drop.click();
  };
  /** Čelo vybrané přihrádky ze zúžené nabídky. */
  const cell = async (fn: string) => {
    await page.getByTestId('cm-tab-pridat').click();
    await page.getByTestId('cm-page').getByTestId('cm-group-cela').click();
    await page.getByTestId('cm-page').getByTestId(`cm-fn-${fn}`).click();
  };
  const acts: (() => Promise<void>)[] = [
    async () => (await placeFn(page, 'vnitrek', 'policeP'), await pick()),
    async () => (await clear(), await placeFn(page, 'vnitrek', 'pricka'), await pick()),
    async () => (await clear(), await pick(), await cell('dvL')),
    async () => (await clear(), await pick(), await cell('zasuvky')),
    async () => (
      await clear(),
      await addGroup(page, 'sablony'),
      await page.getByTestId('cm-template-chest').click()
    ),
    // Dekor je u vybraného dílce – druhý klik na totéž místo vybere dílec.
    async () => {
      await clear();
      await pick();
      await expect(page.getByTestId('cab-editor-pic')).not.toHaveAttribute('data-picked', '[]');
      await page.waitForTimeout(600); // ne dvojklik
      await pick();
      await page.getByTestId('cm-tab-nastavit').click();
      await expand(page, 'cm-board-palette');
      await page.locator('[data-testid^="tb-paint-ltd"]').first().click();
    },
  ];
  let i = 0;
  const model = () =>
    page.evaluate(() => {
      const { spaces, boards, roles } = Object.values(window.__bim!.model().cabinets)[0]!;
      return JSON.stringify({ spaces, boards, roles });
    });
  for (const act of acts) {
    const before = await model();
    await act();
    await expect.poll(model).not.toBe(before);
    if (i++ % 2) {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Control+z');
    } else await page.getByTestId('undo').click();
    await expect.poll(model).toBe(before);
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
  // 7: posun prostředním tlačítkem – kresba se posune (obrys skříně ve velké kresbě).
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const out = page.getByTestId('cab-editor-pic').locator('.d-out').first();
  const first = async () => {
    const b = (await out.boundingBox())!;
    return [b.x, b.y];
  };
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
