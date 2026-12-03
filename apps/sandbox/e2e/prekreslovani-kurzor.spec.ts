// Prohlížečové testy kola 3b (revize 58-1, 54-2, 51-1): pohyb myši překresluje jen aktivní plátno a to, co
// je u kurzoru; po změně modelu myší se musí aktualizovat i panely, zámky kót a druhé okno; náhled při
// tažení ukazuje správný stav. Zastaralé okno nebo panel je horší chyba než pomalé překreslení.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, dims, moveTo, open, perms, px, run, wall, wallById, type Pt } from './helpers.ts';

/**
 * Počet pixelů plátna `testid` tmavších než `limit` (součet R + G + B): v obdélníku daném dvěma body v px
 * stránky, nebo na celém plátně. Limit 300 = černé čáry; 720 = cokoli jiného než bílý podklad (i šedá
 * výplň a modrý obrys vybrané stěny).
 */
async function ink(page: Page, testid: string, box?: readonly [Pt, Pt], limit = 300): Promise<number> {
  return page.evaluate(
    ([id, b, max]) => {
      const c = document.querySelector<HTMLCanvasElement>(`[data-testid="${id}"]`)!;
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      const [p, q] = b ?? [
        { x: r.left, y: r.top },
        { x: r.right, y: r.bottom },
      ];
      const x = Math.round((Math.min(p.x, q.x) - r.left) * k);
      const y = Math.round((Math.min(p.y, q.y) - r.top) * k);
      const w = Math.max(1, Math.round(Math.abs(q.x - p.x) * k));
      const h = Math.max(1, Math.round(Math.abs(q.y - p.y) * k));
      const d = c.getContext('2d')!.getImageData(x, y, w, h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! < max && d[i + 3]! > 200) n++;
      return n;
    },
    [testid, box ?? null, limit] as const,
  );
}

const endGrip = async (page: Page) =>
  (await page.evaluate(() => window.__bim!.grips())).find((x) => x.end === 'end')!.at;
const status = (page: Page) => page.locator('.status-info').innerText();

test('revize 58-1, 51-1: při tažení běží tracker a náhled s kurzorem, po puštění se aktualizují panely', async ({
  page,
}) => {
  await open(page);
  const id = await wall(page, { x: 0, y: 0 }, { x: 0, y: 2000 });
  const above = [await px(page, -300, 2600), await px(page, 0, 3200)] as const;
  // Souřadnice ve spodní liště jdou s kurzorem (část u kurzoru se překresluje při pohybu myši).
  await moveTo(page, 3000, -800);
  const first = await status(page);
  await moveTo(page, 3500, -600);
  expect(await status(page)).not.toBe(first);
  // Vybraná stěna má modrý obrys a šedou výplň: počítá se vše mimo bílý podklad.
  const drawn = () => ink(page, 'drawing-canvas', above, 720);
  const empty = await drawn();
  // Výběr klikem: info box (panel) ukáže vlastnosti stěny hned.
  await clickAt(page, -150, 1000);
  await expect(page.getByTestId('prop-function')).toBeVisible();
  await expect(page.locator('.status-info')).toContainText('výběr 1');
  // Tažení uzlu: tracker a náhled sledují kurzor, model se ještě nemění.
  const g = await endGrip(page);
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  for (const y of [2600, 3000, 3500]) {
    await moveTo(page, 0, y, 4);
    await expect(page.getByTestId('tracker-Délka')).toContainText(String(y));
  }
  await expect.poll(drawn).toBeGreaterThan(empty + 20);
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(2000, 6);
  await page.mouse.up();
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(3500, 6);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('prop-function')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await moveTo(page, 3000, -800);
  await expect.poll(drawn).toBe(empty);
  await expect(page.getByTestId('redo')).toBeEnabled();
  // Druhá změna jen myší: horní lišta (panel) se po puštění aktualizuje – krok Znovu zanikne.
  await clickAt(page, -150, 1000);
  const g2 = await endGrip(page);
  await page.mouse.move(g2.x, g2.y);
  await page.mouse.down();
  await moveTo(page, 0, 2600, 4);
  await page.mouse.up();
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(2600, 6);
  await expect(page.getByTestId('redo')).toBeDisabled();
});

test('revize 54-2: zámek trvalé kóty jde po změně modelu myší na nové místo a dá se na něj kliknout', async ({
  page,
}) => {
  await open(page);
  const id = await wall(page, { x: 0, y: 0 }, { x: 0, y: 2000 });
  const viewId = await page.evaluate(() => window.__bim!.viewId());
  await run(page, 'dimension.wholeWall', { wallId: id, viewId, walls: true });
  expect((await dims(page)).length).toBeGreaterThan(0);
  const before = (await perms(page))[0]!;
  // Posun a zoom výkresu: zámek jde s kótou (rozložení se nepočítá znovu, jen převádí na obrazovku).
  await moveTo(page, 1500, 1000);
  await page.mouse.wheel(0, -200);
  const zoomed = (await perms(page))[0]!;
  expect(Math.hypot(zoomed.lock.x - before.lock.x, zoomed.lock.y - before.lock.y)).toBeGreaterThan(2);
  await page.mouse.wheel(0, 200);
  // Změna modelu myší: konec stěny o 1500 výš – kóta i její zámek se posunou.
  await clickAt(page, -150, 1000);
  const g = await endGrip(page);
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  await moveTo(page, 0, 3500, 6);
  await page.mouse.up();
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(3500, 6);
  await page.keyboard.press('Escape');
  const after = (await perms(page))[0]!;
  expect(Math.hypot(after.text.x - zoomed.text.x, after.text.y - zoomed.text.y)).toBeGreaterThan(20);
  // Výběr kóty na novém místě a klik na zámek: zamkne se (zásah myší pracuje s novým rozložením).
  await page.mouse.click(after.line.x, after.line.y);
  const lock = (await perms(page))[0]!.lock;
  await page.mouse.click(lock.x, lock.y);
  expect((await dims(page)).filter((d) => d.locked).length).toBe(1);
  await page.keyboard.press('Control+z');
  expect((await dims(page)).filter((d) => d.locked).length).toBe(0);
});

test('revize 58-1: druhé okno se po změně modelu myší a po Zpět překreslí, pohyb myši ho nemění', async ({
  page,
}) => {
  await open(page);
  const id = await wall(page, { x: 0, y: 0 }, { x: 0, y: 2000 });
  await page.getByTestId('ct-project').click();
  await page.getByTestId('layout-2').click();
  await expect(page.getByTestId('drawing-canvas-passive')).toBeVisible();
  const passive = () => ink(page, 'drawing-canvas-passive');
  await expect.poll(passive).toBeGreaterThan(20);
  const before = await passive();
  // Pohyb, posun kolečkem a tažení bez puštění v aktivním okně druhé okno nezmění.
  await moveTo(page, 600, 900);
  await moveTo(page, 900, 1200);
  expect(await passive()).toBe(before);
  await clickAt(page, -150, 1000);
  const g = await endGrip(page);
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  await moveTo(page, 0, 3000, 6);
  expect(await passive()).toBe(before);
  await page.mouse.up();
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(3000, 6);
  await expect.poll(passive).toBeGreaterThan(before + 20);
  const longer = await passive();
  await page.keyboard.press('Control+z');
  await expect.poll(passive).toBe(before);
  await page.keyboard.press('Control+y');
  await expect.poll(passive).toBe(longer);
});
