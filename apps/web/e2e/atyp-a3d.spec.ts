// Atyp A3d (navrh-atyp-a3d kap. 7, ukázka a3d): pult recepce – panel Ohýbané desky a lamely
// v editoru skříně ukáže kusy čela (rovný / ohýbaný s R) a lamely; Celý pás ohýbaný, pevný počet lamel
// a Nakreslit dráhu… (okno Editoru 2D s dráhou, Hotovo ji uloží).
import { expect, test, type Page } from './base.ts';
import { adv, openFlag } from './nabytek-helpers.ts';

const T = 'navrh-atyp-a3d 7';

async function open(page: Page) {
  await openFlag(page, '&ukazka=a3d');
  const at = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.mark === 'P1')!;
    return { id: c.id, page: window.__bim!.toPage(c.position.x + 2000, c.position.y + 300) };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  await adv(page, 'bent');
  await expect(page.getByTestId('path-parts')).toBeVisible();
  const cab = () => page.evaluate((cid) => window.__bim!.model().cabinets![cid]!, at.id);
  return { id: at.id, cab };
}

test(`${T} body 1, 2, 6: kusy čela, celý pás ohýbaný, pevný počet lamel 80`, async ({ page }) => {
  const { cab } = await open(page);
  const pieces = page.getByTestId('bent-pieces-o1');
  await expect(pieces).toContainText('ohýbaný 1 571 · R 1 000 / 90°');
  await expect(page.getByTestId('slats-info-l1')).toContainText('103 × 585 · rozteč 40');
  await page.getByTestId('bent-split-o1').check();
  await expect.poll(async () => (await cab()).bentBoards?.[0]?.split).toBe('none');
  await expect(pieces).toContainText('ohýbaný 4 121');
  await page.getByTestId('slats-kind-l1').selectOption('count');
  await page.getByTestId('slats-value-l1').fill('80');
  await page.getByTestId('slats-value-l1').press('Enter');
  await expect(page.getByTestId('slats-info-l1')).toContainText('80 × 585');
});

test(`${T}: Nakreslit dráhu… otevře dráhu čela v Editoru 2D, Hotovo bez úpravy nechá vazbu na obrys`, async ({
  page,
}) => {
  const { cab } = await open(page);
  await page.getByTestId('bent-path-o1').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('profile-check')).toContainText('Otevřená dráha, úseků 3');
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toBeHidden();
  expect((await cab()).bentBoards?.[0]?.follow).toMatchObject({ offset: 25 });
  // Po návratu z Editoru 2D je řádek Podrobností znovu sbalený.
  await adv(page, 'bent');
  await expect(page.getByTestId('bent-pieces-o1')).toContainText('R 1 000 / 90°');
});
