// Přesun a kopie s pomocnou čarou pro všechny prvky (pravidla-interakce: Přesun a kopie s pomocnou čarou).
import { expect, test } from '@playwright/test';
import { clickAt, open, room, selection, walls, wall } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('pravidla-interakce / přesun a kopie (všechny prvky)', () => {
  test('přesun a kopie 1: základní bod se přichytí i k vybrané příčce (originálu), ne jen k obvodu', async ({
    page,
  }) => {
    const perimeter = await room(page);
    const part = await wall(page, { x: 2000, y: 0 }, { x: 2000, y: 3000 });
    await clickAt(page, 2000, 1500);
    expect((await selection(page)).walls).toEqual([part]);
    await page.keyboard.press('k');
    // Základní bod kousek vedle líce příčky (x = 2000): přichytí se k líci příčky, ne na zaokrouhlený bod.
    await clickAt(page, 2007, 1503);
    // Cíl na vnitřním líci levé obvodové stěny (x = 0).
    await clickAt(page, 4, 1503);
    await page.keyboard.press('Escape');
    const copies = (await walls(page)).filter(
      (w) => w.id !== part && !perimeter.includes(w.id) && Math.abs(w.path.start.x - w.path.end.x) < 1,
    );
    expect(copies.length).toBe(1);
    // Kopie leží přesně na líci a ve stejné výšce jako příčka (bez posunu o zaokrouhlení bodu).
    expect(copies[0]!.path.start.x).toBeCloseTo(0, 3);
    expect(copies[0]!.path.start.y).toBeCloseTo(0, 3);
  });
});
