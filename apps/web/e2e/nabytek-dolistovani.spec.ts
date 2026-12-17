// Dolištování a sokl (připomínky uživatele 2026-12-11 / 5, 6): šířka lišty ve vlastnostech skříně v editoru,
// ikona Dolištování dotáhne lištu ke stěně; u soklu není volba natočení.
import { expect, test, type Page } from './base.ts';
import { frontPoint, group, openFlag, tool } from './nabytek-helpers.ts';

const P = 'připomínka uživatele (skříně 2026-12-11)';

const boards = (page: Page) =>
  page.evaluate(
    () =>
      (Object.values(window.__bim!.model().cabinets ?? {})[0]?.boards ?? []) as unknown as {
        id: string;
        gen?: string;
        role: string;
        length: number;
      }[],
  );

async function editor(page: Page) {
  await openFlag(page);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-new').click();
  await page.getByTestId('new-project-create').click();
  await page.getByTestId('furniture-menu').click();
  await page.getByTestId('furniture-new-cabinet').click();
  await page.getByTestId('cab-intro-create').click();
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
}

test(`${P} 6: dolištování vlevo ve vlastnostech skříně; Dotáhnout ke stěně vpravo`, async ({ page }) => {
  await editor(page);
  await group(page, 'listy');
  const left = page.getByTestId('cp-filler-left');
  await left.fill('40');
  await left.press('Enter');
  await expect.poll(async () => (await boards(page)).find((b) => b.gen === 'filler-l')?.length).toBe(40);
  // Stěna kousek vpravo od skříně (šířka 800).
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.create', {
      storeyId: Object.keys(h.model().storeys)[0]!,
      typeId: Object.keys(h.model().wallTypes)[0]!,
      path: { kind: 'line', start: { x: 1150, y: -500 }, end: { x: 1150, y: 1500 } },
    });
  });
  await tool(page, 'tb-fillers');
  await expect
    .poll(async () => (await boards(page)).find((b) => b.gen === 'filler-r')?.length ?? 0)
    .toBeGreaterThan(0);
  await expect(page.getByTestId('toast').last()).toContainText('Dolištování');
});

test(`${P} 5: u soklu není volba natočení (u boku ano)`, async ({ page }) => {
  await editor(page);
  const plinth = await frontPoint(page, 400, 40);
  await page.mouse.click(plinth.x, plinth.y);
  await expect(page.getByTestId('board-props')).toContainText('sokl');
  await expect(page.getByTestId('cabinet-board-orientation')).toHaveCount(0);
  const side = await frontPoint(page, 9, 1000);
  await page.mouse.click(side.x, side.y);
  await expect(page.getByTestId('board-props')).toContainText('bok');
  await expect(page.getByTestId('cabinet-board-orientation')).toHaveCount(1);
});
