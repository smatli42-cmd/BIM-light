// Vlastní knihovna skříní SK (STAV-nabytek-knihovna, přepínač knihovna-skrini): skříň s troubou se v editoru
// uloží do knihovny v programu, nástrojem Skříň › Moje skříně se vloží klikem i s troubou, nová verze v knihovně
// se ukáže v info boxu kopie a Aktualizovat z knihovny ji nahradí; Spravovat… přejmenuje položku.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'STAV-nabytek-knihovna SK';

const cabinets = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.cabinets).map((c) => ({
      id: c.id,
      width: c.corpus?.width,
      library: c.library ?? null,
      ovens: Object.values(m.items).filter((i) => i.host?.cabinetId === c.id).length,
    }));
  });

test(`${P} 1, 3–6: uložit skříň s troubou, vložit z Moje skříně, aktualizovat z knihovny, přejmenovat`, async ({
  page,
}) => {
  page.on('dialog', (d) => void d.accept());
  await openFlag(page, '&flags=knihovna-skrini');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
  })) as string[];
  await run(page, 'item.place', { template: 'oven', host: { cabinetId: id, path: [] } });
  await clickAt(page, 300, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('cab-editor-save-library').click();
  await page.getByTestId('cab-save-library-name').fill('Spodní 60 trouba');
  await page.getByTestId('cab-save-library-set').fill('Kuchyň – spodní');
  await page.getByTestId('cab-save-library-ok').click();
  await expect.poll(async () => (await cabinets(page))[0]?.library?.version).toBe(1);
  await page.getByRole('tab', { name: /1\.NP/ }).click();

  // Vložení nástrojem Skříň z Moje skříně (volně levým předním rohem).
  await page.getByTestId('tool-cabinet').click();
  await expect(page.getByTestId('my-cabinet-set')).toContainText('Kuchyň – spodní');
  await page.getByTestId('my-cabinet').click();
  const at = await page.evaluate(() => window.__bim!.toPage(3000, 3000));
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  await page.getByTestId('tool-select').click();
  const copy = (await cabinets(page))[1]!;
  expect(copy).toMatchObject({ width: 600, ovens: 1, library: { name: 'Spodní 60 trouba' } });

  // Nová verze: původní skříň širší, uložit znovu (přepsat po potvrzení).
  await run(page, 'cabinet.setCorpus', { cabinetId: id, width: 700 });
  await page.getByRole('tab', { name: /Editor skříně/ }).click();
  await page.getByTestId('cab-editor-save-library').click();
  await page.getByTestId('cab-save-library-ok').click();
  await expect.poll(async () => (await cabinets(page))[0]?.library?.version).toBe(2);

  await page.getByRole('tab', { name: /1\.NP/ }).click();
  await page.getByTestId('tool-select').click();
  await clickAt(page, 3300, 3300);
  await expect(page.getByTestId('cabinet-library-link')).toContainText('novější verze 2');
  await page.getByTestId('cabinet-library-update').click();
  await expect.poll(async () => (await cabinets(page))[1]?.width).toBe(700);
  expect((await cabinets(page))[1]?.ovens).toBe(1);

  // Správa: přejmenovat a přesunout do jiné sady.
  await page.getByTestId('tool-cabinet').click();
  await page.getByTestId('my-cabinets-manage').click();
  await page.getByTestId('my-cabinet-edit').click();
  await page.getByTestId('my-cabinet-rename').fill('Trouba 70');
  await page.getByTestId('my-cabinet-move').fill('Kuchyň – vysoké');
  await page.getByTestId('my-cabinet-edit-ok').click();
  await expect(page.getByTestId('my-cabinets-dialog')).toContainText('Kuchyň – vysoké');
  await expect(page.getByTestId('my-cabinets-dialog')).toContainText('Trouba 70');
});
