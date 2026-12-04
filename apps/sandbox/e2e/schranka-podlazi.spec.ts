// Prohlížečové testy kola 7 oprav z revize (50-1): Ctrl+C / Ctrl+V na jiném podlaží vloží výběr všech druhů
// do podlaží aktivního pohledu. Scéna ?ukazka=schranka-podlazi (1.NP: místnost s oknem, deska, trám, kóty;
// 2.NP prázdné; data vymyšlená).
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schranka-podlazi');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().rooms).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.05, 400, 600));
}

/** Počty prvků po podlažích: [stěny + desky + trámy, okna, místnosti, kóty]. */
const counts = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const of = (name: string) => Object.values(m.storeys).find((s) => s.name === name)!.id;
    const on = (id: string) => [
      Object.values(m.elements).filter((e) => e.storeyId === id).length,
      Object.values(m.openings).filter((o) => o.storeyId === id).length,
      Object.values(m.rooms).filter((r) => r.storeyId === id).length,
      Object.values(m.dimensions).filter((d) => d.storeyId === id).length,
    ];
    return { first: on(of('1.NP')), second: on(of('2.NP')) };
  });

test('revize 50-1: Ctrl+A, Ctrl+C v 1.NP a Ctrl+V ve 2.NP vloží stěny, okno, místnost, desku, trám i kóty do 2.NP; jedno Ctrl+Z vše vrátí', async ({
  page,
}) => {
  await open(page);
  const before = await counts(page);
  expect(before.first).toEqual([6, 1, 1, 2]);
  expect(before.second).toEqual([0, 0, 0, 0]);
  await clickAt(page, 9000, 2000);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await expect(page.getByTestId('toast').first()).toContainText('Zkopírováno');
  await page.getByTestId('open-storey-2.NP').click();
  await page.keyboard.press('Control+v');
  await clickAt(page, 3000, 2000);
  const after = await counts(page);
  expect(after.second).toEqual(before.first);
  expect(after.first).toEqual(before.first);
  // Vložené prvky jsou vybrané (uživatel je vidí v aktivním pohledu).
  expect((await selection(page)).walls).toHaveLength(4);
  const integrity = await page.evaluate(
    () => (window.__bim!.query('model.integrity', {}) as { issues: unknown[] }).issues,
  );
  expect(integrity).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await counts(page)).toEqual(before);
});

test('revize 50-1: samotné okno se na jiné podlaží nevloží – hláška a model beze změny', async ({ page }) => {
  await open(page);
  const before = await counts(page);
  const window1 = await page.evaluate(() => Object.keys(window.__bim!.model().openings)[0]!);
  await clickAt(page, 2750, 0);
  expect((await selection(page)).openings).toEqual([window1]);
  await page.keyboard.press('Control+c');
  await page.getByTestId('open-storey-2.NP').click();
  await page.keyboard.press('Control+v');
  await clickAt(page, 3000, 2000);
  await expect(page.getByTestId('toast').last()).toContainText('jen se stěnou');
  expect(await counts(page)).toEqual(before);
});
