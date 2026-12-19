// Moje atypy A5b (akceptační list A5b, ukázka moje-atypy): sestava a atyp se uloží do knihovny v programu,
// z nabídky Nábytek › Moje atypy se vloží vcelku (mezerník otočí), nová verze se ukáže v info boxu kopie
// a Aktualizovat z knihovny ji nahradí; Spravovat… přejmenuje a smaže položku.
import { expect, test, type Page } from './base.ts';
import { openFlag, openFurniture } from './nabytek-helpers.ts';

const T = 'A5b akceptační list';

const state = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const as = Object.values(m.furnitureAssemblies);
    return {
      assemblies: as.map((a) => ({ id: a.id, mark: a.mark, library: a.library ?? null })),
      cabinets: Object.keys(m.cabinets).length,
      wardrobe: Object.values(m.cabinets).filter((c) => c.name === 'Šatní skříň').length,
    };
  });

async function select(page: Page, x: number, y: number) {
  const at = await page.evaluate(([px, py]) => window.__bim!.toPage(px!, py!), [x, y]);
  await page.mouse.click(at.x, at.y);
}

test(`${T} 1–7: uložit sestavu a atyp, vložit z Moje atypy, aktualizovat, přejmenovat a smazat`, async ({
  page,
}) => {
  page.on('dialog', (d) => void d.accept());
  await openFlag(page, '&ukazka=moje-atypy');
  const before = await state(page);

  // 1, 2: Uložit sestavu… a Uložit atyp… z info boxu.
  await select(page, 300, 2400);
  await page.getByTestId('atyp-save').click();
  await page.getByTestId('atyp-save-name').fill('Linka 2 m');
  await page.getByTestId('atyp-save-ok').click();
  await expect.poll(async () => (await state(page)).assemblies[0]?.library?.version).toBe(1);
  await page.keyboard.press('Escape');
  await select(page, 3500, 2400);
  await page.getByTestId('atyp-save').click();
  await page.getByTestId('atyp-save-ok').click();
  await expect(page.getByTestId('atyp-library-link')).toContainText('verze 1');
  await page.keyboard.press('Escape');

  // 4: vložit sestavu z Moje atypy, mezerník otočí, klik vloží vcelku.
  await openFurniture(page);
  await page.getByTestId('my-atyps-tab-assembly').click();
  await page.getByTestId('my-atyp').filter({ hasText: 'Linka 2 m' }).click();
  const at = await page.evaluate(() => window.__bim!.toPage(1000, 800));
  await page.mouse.move(at.x, at.y);
  await page.keyboard.press(' ');
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await state(page)).assemblies.length).toBe(2);
  const now = await state(page);
  expect(now.cabinets).toBe(before.cabinets + 4);
  expect(now.assemblies[1]!.mark).not.toBe(now.assemblies[0]!.mark);
  expect(now.assemblies[1]!.library).toMatchObject({ name: 'Linka 2 m', version: 1 });
  await page.keyboard.press('Escape');

  // 5, 6: nová verze originálu, kopie ohlásí novější verzi a Aktualizovat z knihovny ji nahradí.
  await select(page, 300, 2400);
  await page.getByTestId('atyp-save').click();
  await page.getByTestId('atyp-save-ok').click();
  await expect.poll(async () => (await state(page)).assemblies[0]?.library?.version).toBe(2);
  await page.keyboard.press('Escape');
  await select(page, 1000, 800);
  await expect(page.getByTestId('atyp-library-link')).toContainText('novější verze 2');
  await page.getByTestId('atyp-library-update').click();
  await expect.poll(async () => (await state(page)).assemblies[1]?.library?.version).toBe(2);
  await page.keyboard.press('Escape');

  // 7: správa – přejmenovat a smazat.
  await openFurniture(page);
  await page.getByTestId('my-atyps-manage').click();
  const dlg = page.getByTestId('my-atyps-dialog');
  await expect(dlg.getByTestId('my-atyp-row')).toHaveCount(2);
  await dlg.getByTestId('my-atyp-edit').first().click();
  await dlg.getByTestId('my-atyp-rename').fill('Kuchyň K01');
  await dlg.getByTestId('my-atyp-rename-ok').click();
  await expect(dlg).toContainText('Kuchyň K01');
  await dlg.getByTestId('my-atyp-remove').first().click();
  await expect(dlg.getByTestId('my-atyp-row')).toHaveCount(1);
});
