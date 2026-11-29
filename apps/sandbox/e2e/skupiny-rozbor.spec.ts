// Skupiny podle schváleného rozboru (docs/skupiny-rozbor.md, 2026-11-29) – skutečné klikání v ?ukazka=skupiny.
import { expect, test, type Page } from '@playwright/test';
import { clickAt } from './helpers.ts';

interface G {
  id: string;
  typeId: string;
  placement: { rotationDeg: number; mirrored: boolean };
  memberIds: readonly string[];
}
const groups = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.groups).map((g) => ({ ...g, name: m.groupTypes[g.typeId]?.name ?? '' }));
  }) as Promise<(G & { name: string })[]>;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skupiny');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.05, 60, 650));
});

test.describe('skupiny-rozbor 13: otočit / zrcadlit skupinu z desky a trámů', () => {
  test('R s kopií: pergola P1 se otočí o 90° jako nová propojená instance', async ({ page }) => {
    await clickAt(page, 15800, 7300);
    await expect(page.getByTestId('group-name')).toHaveValue('Pergola P1');
    await page.keyboard.press('r');
    await page.getByTestId('opt-group-linked').click();
    await page.getByTestId('opt-copy').check();
    await clickAt(page, 13000, 7000, 'Alt');
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    const p = (await groups(page)).filter((g) => g.name === 'Pergola P1');
    expect(p.map((g) => g.placement.rotationDeg).sort((a, b) => a - b)).toEqual([0, 30, 90]);
  });

  test('F se Shiftem: pergola P1 se zrcadlí na místě, prvky si nechají id', async ({ page }) => {
    const before = (await groups(page)).find((g) => g.name === 'Pergola P1' && !g.placement.rotationDeg)!;
    await clickAt(page, 15800, 7300);
    await page.keyboard.press('f');
    await clickAt(page, 12000, 0, 'Alt');
    await clickAt(page, 12000, 3000, 'Shift');
    const after = (await groups(page)).find((g) => g.id === before.id)!;
    expect(after.placement.mirrored).toBe(true);
    expect(after.memberIds).toEqual(before.memberIds);
  });
});
