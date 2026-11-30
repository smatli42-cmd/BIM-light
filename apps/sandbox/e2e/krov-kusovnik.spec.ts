// Prohlížečové testy krovu S4d (výstupy pro tesaře, 2026-11-30): střecha → Krov → Výkresy krovu vytvoří
// Půdorys krovu a Příčnou vazbu (jedno Undo); trám ukáže svoji pozici; Kusovník krovu má řádek za pozici.
import { expect, test, type Page } from '@playwright/test';

interface Table {
  rows: { kind: string; cells: Record<string, number | string> }[];
}

const names = (page: Page) =>
  page.evaluate(() => [
    ...(window.__bim!.query('project.info', {}) as { views: { name: string }[] }).views.map((v) => v.name),
    ...(window.__bim!.query('section.list', {}) as { name: string }[]).map((s) => s.name),
  ]);

test('S4d: střecha → Krov → Výkresy krovu = Půdorys krovu a Příčná vazba, jedno Undo; pozice trámu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-vazby&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const rid = await page.evaluate(() => (window.__bim!.query('roof.list', {}) as { id: string }[])[0]!.id);
  const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), rid);
  await page.mouse.click(at!.x, at!.y);
  await page.getByTestId('roof-frame-drawings').click();
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(['Půdorys krovu', 'Příčná vazba']));
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await names(page)).includes('Příčná vazba')).toBe(false);
  const t = (await page.evaluate(() =>
    window.__bim!.query('schedule.table', { scheduleId: 'schedule-beam-cut-list' }),
  )) as Table;
  const items = t.rows.filter((r) => r.kind === 'item');
  expect(items.map((r) => r.cells['position'])).toEqual(items.map((_, i) => i + 1));
});
