// Prohlížečové testy: volba napojení konce stěny (hlášení uživatele 2026-11-29) – info box › Napojení
// a klik na značku napojení v rohu vybrané stěny (přepne průběžnou stěnu).
import { expect, test } from '@playwright/test';
import { clickAt, clickPx, open, room } from './helpers.ts';

const H = 'hlášení uživatele 2026-11-29 / napojení stěn';
type Row = { wallId: string; start: { style: string }; end: { style: string } };
const styles = (page: import('@playwright/test').Page) =>
  page.evaluate(() => window.__bim!.query('wall.joinStyles', {}) as Row[]);

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe(`${H}`, () => {
  test(`${H}: info box › Napojení – volba konce změní roh, druhá stěna ukazuje opačnou`, async ({ page }) => {
    const [left, top] = await room(page);
    await clickAt(page, -150, 1500);
    const box = page.getByTestId('wall-joins');
    await expect(box).toBeVisible();
    const endSel = box.getByTestId('join-end');
    await expect(endSel).toHaveValue('auto');
    await endSel.selectOption('through');
    const rows = await styles(page);
    expect(rows.find((r) => r.wallId === left)?.end.style).toBe('through');
    expect(rows.find((r) => r.wallId === top)?.start.style).toBe('butt');
    await endSel.selectOption('none');
    expect((await styles(page)).find((r) => r.wallId === left)?.end.style).toBe('none');
    await page.keyboard.press('Control+z');
    expect((await styles(page)).find((r) => r.wallId === left)?.end.style).toBe('through');
  });

  test(`${H}: klik na značku napojení přepne průběžnou stěnu`, async ({ page }) => {
    const [left, top] = await room(page);
    await clickAt(page, -150, 1500);
    const markers = await page.evaluate(() => window.__bim!.joinMarkers());
    expect(markers).toHaveLength(2);
    const m = markers.find((x) => x.end === 'end')!;
    await clickPx(page, m.at);
    let rows = await styles(page);
    expect(rows.find((r) => r.wallId === left)?.end.style).toBe('through');
    expect(rows.find((r) => r.wallId === top)?.start.style).toBe('butt');
    const again = (await page.evaluate(() => window.__bim!.joinMarkers())).find((x) => x.end === 'end')!;
    await clickPx(page, again.at);
    rows = await styles(page);
    expect(rows.find((r) => r.wallId === left)?.end.style).toBe('butt');
    // Výběr zůstal na stěně (klik na značku nevybírá).
    expect(await page.evaluate(() => window.__bim!.selection())).toMatchObject({ walls: [left] });
  });
});
