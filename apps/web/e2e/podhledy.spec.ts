// Podhledy P1, P3 a P4 (docs/navrh-podhledy.md, maketa): nástroj z palety, klik do místnosti, panel, řez.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Ceilings = { ceilings: Record<string, { height: { from: string; value: number } }> };

test('navrh-podhledy P1: klik do místnosti založí podhled, panel mu změní výšku a Zpět vše vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  const heights = () =>
    page.evaluate(() =>
      Object.values((window.__bim!.model() as unknown as Ceilings).ceilings).map((c) => c.height),
    );
  await page.getByTestId('tool-ceiling').click();
  await expect(page.getByTestId('ceiling-clear')).toHaveValue('2650');
  await expect(page.getByTestId('ceiling-drop')).toHaveValue('150');
  const at = await px(page, 5000, 1500);
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('ceiling-tab-set').click();
  await expect(page.getByTestId('ceiling-area')).toContainText('36,00');
  await expect(page.getByTestId('ceiling-room-volume')).toContainText('95,4');
  expect(await heights()).toEqual([{ from: 'slab', value: 150 }]);

  await page.getByTestId('ceiling-level-base').click();
  const clear = page.getByTestId('ceiling-clear');
  await clear.fill('2500');
  await clear.press('Enter');
  await expect.poll(heights).toEqual([{ from: 'floor', value: 2500 }]);
  await expect(page.getByTestId('ceiling-drop')).toHaveValue('300');
  await page.getByTestId('undo').click();
  await page.getByTestId('undo').click();
  await expect.poll(heights).toEqual([]);
});

test('navrh-podhledy P3: ostrůvek z dlaždice, tah ke stěně a smazání, čela jdou s ním', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-ceiling').click();
  const room = await px(page, 5000, 1500);
  await page.mouse.click(room.x, room.y);
  await page.getByTestId('ceiling-add-island').click();
  const at = await px(page, 3300, 1700);
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('infobox-title')).toHaveText('Ostrůvek');
  await expect(page.getByTestId('ceiling-level-width')).toHaveValue('1800');
  // Tah k levé stěně: přichytí se na odstup 0.
  const to = await px(page, 960, 1700);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move((at.x + to.x) / 2, to.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('ceiling-level-left')).toHaveValue('0');
  await page.getByTestId('ceiling-level-close').click();
  await page.getByTestId('ceiling-tab-set').click();
  // U stěny čelo není: 2 × 1,8 + 0,9 m.
  await expect(page.getByTestId('ceiling-edge')).toContainText('Ostrůvek / Základní, 4,50 m');
  await page.getByTestId('ceiling-tab-add').click();
  await page.getByTestId('ceiling-add-band').click();
  await expect(page.getByTestId('ceiling-level-width')).toHaveValue('500');
  await page.getByTestId('ceiling-delete').click();
  await page.getByTestId('ceiling-tab-set').click();
  await expect(page.getByTestId('ceiling-edge')).toHaveCount(1);
});

test('navrh-podhledy P4: klik na hranu změní její tvar i míry, klik do kaslíku u oken otevře stěnu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy-hrany');
  await page.waitForFunction(() => !!window.__bim);
  const click = async (x: number, y: number) => {
    const at = await px(page, x, y);
    await page.mouse.move(at.x, at.y);
    await page.mouse.click(at.x, at.y);
  };
  const title = page.getByTestId('infobox-title');
  await click(5000, 700);
  await expect(title).toHaveText('Podhled');
  await click(5000, 700);
  await expect(title).toHaveText('LED kaslík');
  await expect(page.getByTestId('ceiling-edge-place')).toHaveText('Hrana Pás po obvodu / Základní');
  await page.getByTestId('ceiling-kind-sloped').click();
  await expect(title).toHaveText('Šikmé čelo');
  await expect(page.getByTestId('ceiling-edge-angle')).toHaveValue('45');
  await page.getByTestId('undo').click();
  await expect(title).toHaveText('LED kaslík');
  await click(3600, 100);
  await expect(page.getByTestId('ceiling-edge-place')).toHaveText('Stěna jižní, okna');
  await page.getByTestId('ceiling-edge-close').click();
  await page.getByTestId('ceiling-tab-set').click();
  await expect(page.getByTestId('ceiling-led')).toHaveText('21,30 m');
});

test('navrh-podhledy P4: ostrůvku se číslem zaoblí rohy a dostane LED kaslík dokola', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tool-ceiling').click();
  const room = await px(page, 5000, 1500);
  await page.mouse.click(room.x, room.y);
  await page.getByTestId('ceiling-add-island').click();
  const at = await px(page, 3300, 1700);
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  const radius = page.getByTestId('ceiling-level-radius');
  await radius.fill('250');
  await radius.press('Enter');
  await page.getByTestId('ceiling-kind-led').click();
  await page.getByTestId('ceiling-level-close').click();
  await page.getByTestId('ceiling-tab-set').click();
  // Obvod 2 × (1,3 + 0,4) m a čtyři čtvrtkruhy o poloměru 250 mm.
  await expect(page.getByTestId('ceiling-led')).toHaveText('4,97 m');
  await expect(page.getByTestId('ceiling-edge')).toContainText('LED kaslík');
});
