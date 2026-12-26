// Dolištování a sokl (připomínky uživatele 2026-12-11 / 5, 6): šířka lišty ve vlastnostech skříně v editoru,
// Dotáhnout ke stěnám dotáhne lištu ke stěně; u soklu není volba natočení.
import { expect, test, type Page } from './base.ts';
import { addGroup, frontPoint, openFlag, openNew } from './nabytek-helpers.ts';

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
  await openNew(page);
  await page.getByTestId('cm-new-d_prazdny').click();
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const at = await page.evaluate(() => window.__bim!.toPage(0, 0));
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
}

test(`${P} 6: dolištování vlevo ve vlastnostech skříně; Dotáhnout ke stěně vpravo`, async ({ page }) => {
  await editor(page);
  await addGroup(page, 'listy');
  await page.getByTestId('cm-page').getByTestId('cm-fn-listaL').click();
  const left = page.getByTestId('cm-filler-left');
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
  await page.getByTestId('cm-page').getByTestId('cm-fn-listyV').click();
  await expect
    .poll(async () => (await boards(page)).find((b) => b.gen === 'filler-r')?.length ?? 0)
    .toBeGreaterThan(0);
  await expect(page.getByTestId('toast').last()).toContainText('Dolištování');
});

test(`${P} 5: u soklu není volba natočení (u boku ano)`, async ({ page }) => {
  await editor(page);
  const plinth = await frontPoint(page, 400, 40);
  await page.mouse.click(plinth.x, plinth.y);
  await page.getByTestId('cm-tab-nastavit').click();
  await expect(page.getByTestId('board-props')).toContainText('sokl');
  await page.getByTestId('cm-board-role').click();
  await expect(page.getByTestId('cabinet-board-orientation')).toHaveCount(0);
  const side = await frontPoint(page, 9, 1000);
  await page.mouse.click(side.x, side.y);
  await page.getByTestId('cm-tab-nastavit').click();
  await expect(page.getByTestId('board-props')).toContainText('bok');
  await page.getByTestId('cm-board-role').click();
  await expect(page.getByTestId('cabinet-board-orientation')).toHaveCount(1);
});
