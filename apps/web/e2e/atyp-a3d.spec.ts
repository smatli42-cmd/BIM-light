// Atyp A3d (navrh-atyp-a3d kap. 7, ukázka a3d): pult recepce – Desky a tvary › Ohýbaná deska a Latě a lamely
// v editoru skříně ukážou kusy čela (rovný / ohýbaný s R) a lamely; Celý pás ohýbaný, pevný počet lamel
// a Nakreslit dráhu (okno Editoru 2D s dráhou, Hotovo ji uloží).
import { expect, test, type Page } from './base.ts';
import { addFn, openFlag } from './nabytek-helpers.ts';

const T = 'navrh-atyp-a3d 7';

async function open(page: Page) {
  await openFlag(page, '&ukazka=a3d');
  const at = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets ?? {}).find((x) => x.mark === 'P1')!;
    return { id: c.id, page: window.__bim!.toPage(c.position.x + 2000, c.position.y + 300) };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  await addFn(page, 'desky', 'ohyb');
  const cab = () => page.evaluate((cid) => window.__bim!.model().cabinets![cid]!, at.id);
  return { id: at.id, cab };
}

test(`${T} body 1, 2, 6: kusy čela, celý pás ohýbaný, pevný počet lamel 80`, async ({ page }) => {
  const { cab } = await open(page);
  const pieces = page.getByTestId('cm-bent-pieces-o1');
  await expect(pieces).toContainText('Ohyb R 1 000, 90°');
  await expect(pieces).toContainText('1 571');
  await page.getByTestId('cm-bent-whole').click();
  await expect.poll(async () => (await cab()).bentBoards?.[0]?.split).toBe('none');
  await expect(pieces).toContainText('4 121');
  await addFn(page, 'desky', 'lamely');
  const slats = page.getByTestId('cm-page');
  await expect(slats).toContainText('103 ks po 40 mm');
  await expect(page.getByTestId('cm-slats-height')).toHaveValue('585');
  await page.getByTestId('cm-slats-kind-count').click();
  await page.getByTestId('cm-slats-value').fill('80');
  await page.getByTestId('cm-slats-value').press('Enter');
  await expect(slats).toContainText('80 ks po');
});

test(`${T}: Nakreslit dráhu… otevře dráhu čela v Editoru 2D, Hotovo bez úpravy nechá vazbu na obrys`, async ({
  page,
}) => {
  const { cab } = await open(page);
  await page.getByTestId('cm-bent-path-o1').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('profile-check')).toContainText('Otevřená dráha, úseků 3');
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toBeHidden();
  expect((await cab()).bentBoards?.[0]?.follow).toMatchObject({ offset: 25 });
  await expect(page.getByTestId('cm-bent-pieces-o1')).toContainText('Ohyb R 1 000, 90°');
});
