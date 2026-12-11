// Prohlížečový test k chybě od uživatele (náhled stresni-okna, verze 24caafa2, 2026-12-11): „nejde mi vložit střešní okno ani
// v půdorysu ani ve 3D“. Příčina: klik určil jen rovinu a polohu po okapu, výška se vzala z typu (SH 1000),
// takže okno skočilo k okapu – v ukázce do pole s jiným oknem. Nástroj teď staví okno středem do bodu kliku.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'navrh-stresni-okna 3.6 (chyba od uživatele 2026-12-11)';

const ids = (page: Page) =>
  page.evaluate(() => Object.keys(window.__bim!.model().slabOpenings)) as Promise<string[]>;
/** Střed obrysu otvoru v půdorysu. */
const centerOf = (page: Page, id: string) =>
  page.evaluate((x) => {
    const o = window.__bim!.model().slabOpenings[x]!;
    const n = o.outline.length;
    return o.outline.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n }), { x: 0, y: 0 });
  }, id);

test(`${P}: klik do roviny střechy v půdorysu vloží okno se středem v bodě kliku`, async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?flags=stresni-okna&ukazka=stresni-okna');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.06, 150, 700));
  const before = await ids(page);
  await page.getByTestId('tool-roofWindow').click();
  // Jižní rovina výš nad okny (bod 2500 / 3200), mimo existující okna.
  await clickAt(page, 2500, 3200);
  await expect.poll(async () => (await ids(page)).length).toBe(before.length + 1);
  const id = (await ids(page)).find((x) => !before.includes(x))!;
  const c = await centerOf(page, id);
  expect(Math.abs(c.y - 3200)).toBeLessThan(150);
});

test(`${P}: ve 3D klik do střechy vloží okno`, async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?flags=stresni-okna&ukazka=stresni-okna');
  await page.waitForFunction(() => !!window.__bim);
  // 3D jako uživatel: Obsah › 3D otevře 3D záložku místo půdorysu.
  await page.getByText('3D', { exact: true }).last().click();
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const roofId = await page.evaluate(
    () => Object.values(window.__bim!.model().elements).find((e) => e.category === 'roof')!.id,
  );
  await page.getByTestId('tool-roofWindow').click();
  const before = await ids(page);
  const at = (await page.evaluate((x) => window.__bim3d!.pageOf(x), roofId))!;
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await ids(page)).length).toBe(before.length + 1);
  // Okno je pod bodem kliku: na obrazovce se střed nového okna promítne blízko místa kliku.
  const id = (await ids(page)).find((x) => !before.includes(x))!;
  await expect.poll(() => page.evaluate((x) => window.__bim3d!.pageOf(x), id)).not.toBeNull();
  const w = (await page.evaluate((x) => window.__bim3d!.pageOf(x), id))!;
  expect(Math.hypot(w.x - at.x, w.y - at.y)).toBeLessThan(40);
  // Klik mimo střechu (roh plátna, obloha): hláška je vidět i ve 3D okně (dřív se ukázala jen v půdorysu).
  const box = (await page.getByTestId('canvas-3d').boundingBox())!;
  await page.mouse.click(box.x + 10, box.y + 10);
  await expect(page.getByTestId('toast')).toBeVisible();
  await expect(page.getByTestId('toast')).toContainText('Klikni do šikmé plochy střechy');
});
