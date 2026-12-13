// Prohlížečové testy nástroje Řez (info box podle Arditu): rovný řez třemi kliky (začátek, konec, strana),
// hloubka a styl řezu z info boxu, zalomený řez, výběr značky, úchyt konce, dvojklik (řez v okně) a Del.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, model, open, px, run } from './helpers.ts';

interface SectionData {
  points: { x: number; y: number }[];
  direction: string;
  depth: number | null;
  presetId: string | null;
}

const sections = async (page: Page) =>
  Object.values(((await model(page)) as unknown as { sections: Record<string, SectionData> }).sections);

test.beforeEach(async ({ page }) => {
  await open(page);
});

test('nástroj Řez: začátek, konec a klik na stranu pohledu vytvoří řez', async ({ page }) => {
  await page.getByTestId('tool-section').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('Řez');
  await page.getByTestId('section-depth').fill('5000');
  await page.getByTestId('section-depth').press('Enter');
  await clickAt(page, 0, 0);
  await clickAt(page, 5000, 0);
  await clickAt(page, 2500, 1000);
  const [sec] = await sections(page);
  expect(sec?.points).toEqual([
    { x: 0, y: 0 },
    { x: 5000, y: 0 },
  ]);
  expect([sec?.direction, sec?.depth]).toEqual(['left', 5000]);
});

test('nástroj Řez: styl řezu z rozbalovače; hloubka je pak jen ke čtení', async ({ page }) => {
  await page.getByTestId('tool-section').click();
  await page.getByTestId('section-preset').selectOption({ label: 'Řez – celá hloubka' });
  await expect(page.getByTestId('section-depth')).toBeDisabled();
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 0);
  await clickAt(page, 2000, -1000);
  const [sec] = await sections(page);
  expect(sec?.presetId).toBeTruthy();
  expect(sec?.direction).toBe('right');
});

test('nástroj Řez: zalomený řez – úseky kolmo a rovnoběžně, Enter ukončí, klik dá stranu', async ({
  page,
}) => {
  await page.getByTestId('tool-section').click();
  await page.getByTestId('section-method-jogged').click();
  for (const [x, y] of [
    [0, 0],
    [3000, 0],
    [3000, 2000],
    [6000, 2000],
  ] as const)
    await clickAt(page, x, y);
  await page.keyboard.press('Enter');
  await clickAt(page, 1000, 3000);
  const [sec] = await sections(page);
  expect(sec?.points).toHaveLength(4);
  expect(sec?.points[2]).toEqual({ x: 3000, y: 2000 });
});

test('výběr řezu: klik na čáru, úchyt konce prodlouží, dvojklik otevře řez v okně, Del smaže', async ({
  page,
}) => {
  await run(page, 'section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } });
  await clickAt(page, 2500, 0);
  await expect(page.getByTestId('infobox-title')).toHaveText('Řez');
  await expect(page.getByTestId('section-name')).toHaveValue('Řez A');
  await dragPx(page, await px(page, 5000, 0), await px(page, 6000, 0));
  await expect.poll(async () => (await sections(page))[0]?.points[1]?.x).toBe(6000);
  await page.getByTestId('section-flip').click();
  await expect.poll(async () => (await sections(page))[0]?.direction).toBe('right');
  await page.mouse.dblclick((await px(page, 2500, 0)).x, (await px(page, 2500, 0)).y);
  // Dvojklik na značku otevře řez v okně místo půdorysu; podlaží z Obsahu vrátí půdorys.
  await expect(page.getByTestId('section-label')).toHaveText('Řez · Řez A · 1:100');
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-storey-1.NP').click();
  // Nové plátno půdorysu se usadí (velikost, první snímek), než se do něj klikne.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect(page.getByTestId('drawing-canvas')).toBeVisible();
  await clickAt(page, 2500, 0);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await sections(page)).length).toBe(0);
});

test('pokyn uživatele 2026-12-13: označení řezu přepsat v info boxu, duplicita v řadě je jen hláška', async ({
  page,
}) => {
  await run(page, 'section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 }, purpose: 'furniture' });
  await run(page, 'section.create', { start: { x: 0, y: 2000 }, end: { x: 5000, y: 2000 } });
  await clickAt(page, 2500, 2000);
  // Stavební řez po řezu nábytku je A (nábytek má vlastní řadu N1).
  await expect(page.getByTestId('section-mark')).toHaveValue('A');
  await page.getByTestId('section-mark').fill('C');
  await page.getByTestId('section-mark').press('Enter');
  await expect(page.getByTestId('section-name')).toHaveValue('Řez C');
  await expect(page.getByTestId('section-mark-duplicate')).toHaveCount(0);
  await run(page, 'section.create', { start: { x: 0, y: 4000 }, end: { x: 5000, y: 4000 }, mark: 'C' });
  await expect(page.getByTestId('section-mark-duplicate')).toContainText('Řez C');
});
