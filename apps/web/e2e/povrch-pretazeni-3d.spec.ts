// Prohlížečové testy: přetažení povrchu myší z panelu Povrchy na plochu ve 3D (navrh-povrchove-srafy 4.7,
// Rozhodl Code 20–22; pokyn uživatele 2026-12-11). Při tažení se plocha zvýrazní a štítek řekne, co se
// přetře; puštění = příkaz surface.paint (stejný výsledek jako info box a AI), Ctrl+Z ho vrátí jedním krokem.
import { expect, test, type Page } from './base.ts';

const LOOK = 'povrch.cihla-cervena';

interface Face {
  key: string;
  appearanceId: string | null;
  source: string;
}

const faces = (page: Page, id: string) =>
  page.evaluate((elementId) => window.__bim!.query('surface.faces', { elementId }) as Face[], id);

/** Nejvíc vidět plocha ve 3D (prvek, klíč, bod stránky), která ještě nemá cílový povrch. */
const target = (page: Page) =>
  page.evaluate((look) => {
    let best: { id: string; key: string; at: { x: number; y: number; count: number } } | null = null;
    for (const id of window.__bim3d!.elements()) {
      const list = window.__bim!.query('surface.faces', { elementId: id }) as Face[];
      for (const f of list) {
        const at = f.appearanceId === look ? null : window.__bim3d!.faceHitOf(id, f.key);
        if (at && (!best || at.count > best.at.count)) best = { id, key: f.key, at };
      }
    }
    return best;
  }, LOOK);

test('navrh-povrchove-srafy 4.7: tažení povrchu na plochu ve 3D – zvýraznění, štítek, surface.paint, Zpět', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=knihovna-materialu&3d&flags=povrchove-srafy');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  await page.getByTestId('tab-appearances').click();
  await page.getByTestId('appearances-search').fill('cihla červená');
  const source = page.getByTestId(`appearance-${LOOK}`);
  await expect(source).toBeVisible();

  const t = await target(page);
  expect(t).not.toBeNull();
  const { id, key, at } = t!;
  const before = (await faces(page, id)).find((f) => f.key === key)!;

  // Tažení myší: nad plochou se zvýrazní a štítek ukáže povrch a plochu.
  await source.hover();
  await page.mouse.down();
  await page.mouse.move(at.x - 20, at.y - 20, { steps: 5 });
  await page.mouse.move(at.x, at.y, { steps: 5 });
  await expect(page.getByTestId('view3d-drop-label')).toContainText(/cihla červená .*→/);
  await expect.poll(() => page.evaluate(() => window.__bim3d!.highlighted())).toBeGreaterThan(0);
  await page.mouse.up();

  await expect(page.getByTestId('view3d-drop-label')).toHaveCount(0);
  expect(await page.evaluate(() => window.__bim3d!.highlighted())).toBe(0);
  const after = (await faces(page, id)).find((f) => f.key === key)!;
  expect(after).toMatchObject({ appearanceId: LOOK, source: 'paint' });
  // Rozhodl Code 23: přetřená plocha má ve 3D barvu povrchu (cihla), ne barvu materiálu.
  const brick = await page.evaluate(
    (look) =>
      (window.__bim!.query('appearance.list', { q: 'cihla cervena' }) as { id: string; color: string }[])
        .find((a) => a.id === look)!
        .color.toLowerCase(),
    LOOK,
  );
  await expect.poll(() => page.evaluate((i) => window.__bim3d!.paintColors(i), id)).toContain(brick);

  // Jeden krok Zpět vrátí plochu.
  await page.getByTestId('canvas-3d').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await faces(page, id)).find((f) => f.key === key)).toEqual(before);
  expect(await page.evaluate((i) => window.__bim3d!.paintColors(i), id)).not.toContain(brick);
});

test('Rozhodl Code 21: tažení se Shiftem na rovinu střechy přetře i druhou rovinu se stejným povrchem', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=knihovna-materialu&3d&flags=povrchove-srafy');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const roof = await page.evaluate(() => {
    for (const id of window.__bim3d!.elements()) {
      const list = window.__bim!.query('surface.faces', { elementId: id }) as Face[];
      const plane = list.find((f) => f.key.startsWith('plane:'));
      const at = plane && window.__bim3d!.faceHitOf(id, plane.key);
      if (at) return { id, at };
    }
    return null;
  });
  expect(roof).not.toBeNull();
  await page.getByTestId('tab-appearances').click();
  await page.getByTestId('appearances-search').fill('bobrovka');
  const source = page.locator('[data-testid^="appearance-povrch."]').first();
  const look = (await source.getAttribute('data-testid'))!.replace('appearance-', '');

  await source.hover();
  await page.mouse.down();
  await page.mouse.move(roof!.at.x - 20, roof!.at.y, { steps: 5 });
  await page.keyboard.down('Shift');
  await page.mouse.move(roof!.at.x, roof!.at.y, { steps: 5 });
  await expect(page.getByTestId('view3d-drop-label')).toContainText('podobné (1)');
  await page.mouse.up();
  await page.keyboard.up('Shift');

  const after = await faces(page, roof!.id);
  expect(after.filter((f) => f.key.startsWith('plane:')).map((f) => f.appearanceId)).toEqual([look, look]);
});

test('navrh-povrchove-srafy 4.7: puštění mimo 3D okno nic nezmění a zvýraznění zmizí', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=knihovna-materialu&3d&flags=povrchove-srafy');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  await page.getByTestId('tab-appearances').click();
  await page.getByTestId('appearances-search').fill('cihla červená');
  const t = (await target(page))!;
  const before = await faces(page, t.id);
  await page.evaluate(
    () => ((window as unknown as { modelBefore: unknown }).modelBefore = window.__bim!.model()),
  );

  await page.getByTestId(`appearance-${LOOK}`).hover();
  await page.mouse.down();
  await page.mouse.move(t.at.x, t.at.y, { steps: 8 });
  await expect.poll(() => page.evaluate(() => window.__bim3d!.highlighted())).toBeGreaterThan(0);
  // Ven z 3D okna (do půdorysu) a pustit.
  const plan = (await page.locator('[data-testid^="drawing-canvas"]').first().boundingBox())!;
  await page.mouse.move(plan.x + plan.width / 2, plan.y + plan.height / 2, { steps: 8 });
  await page.mouse.up();

  await expect(page.getByTestId('view3d-drop-label')).toHaveCount(0);
  expect(await page.evaluate(() => window.__bim3d!.highlighted())).toBe(0);
  expect(await faces(page, t.id)).toEqual(before);
  // Model je tentýž objekt – žádný příkaz neproběhl (ani prázdný krok Zpět).
  const same = await page.evaluate(
    () => (window as unknown as { modelBefore: unknown }).modelBefore === window.__bim!.model(),
  );
  expect(same).toBe(true);
});
