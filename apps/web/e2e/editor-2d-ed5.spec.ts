// Prohlížečové testy profilu v Editoru 2D (ED5, docs/STAV-editor-2d.md, ukázka ed5): Knihovna 2D
// › Profily s ikonou, dvojklik otevře okno přes celou plochu, kontrola obrysu ✓ / hláška, Hotovo profil
// použije, s chybou okno zůstane a Zavřít bez použití ho zavře; parametrický profil čísly a převod.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';
import { openTile } from './panel-helpers.ts';

const T = 'STAV-editor-2d / ED5';

const profileId = (page: Page, name: string) =>
  page.evaluate((n) => Object.values(window.__bim!.model().profiles).find((p) => p.name === n)!.id, name);

/** Bod plátna okna v mm bloku (převod z data-view plátna). */
async function atMm(page: Page, x: number, y: number): Promise<[number, number]> {
  const canvas = page.getByTestId('editor2d-canvas');
  const v = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
    s: number;
    ox: number;
    oy: number;
  };
  const box = (await canvas.boundingBox())!;
  return [box.x + v.ox + x * v.s, box.y + v.oy - y * v.s];
}

async function openProfiles(page: Page) {
  await openFlag(page, '&ukazka=ed5');
  await openTile(page, 'library2d');
  await expect(page.locator('[data-testid^="profile-item-"]').first()).toBeVisible();
}

test(`${T} 1/6: Knihovna 2D › Profily, dvojklik na Vlys 60 otevře okno s ✓ 60 × 20; Hotovo zavře`, async ({
  page,
}) => {
  await openProfiles(page);
  const id = await profileId(page, 'Vlys 60');
  await page.getByTestId(`profile-item-${id}`).click();
  await expect(page.locator('.sd-detail')).toContainText('60 × 20 mm');
  await page.getByTestId(`profile-item-${id}`).dblclick();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('editor2d-title')).toContainText('Vlys 60');
  await expect(page.getByTestId('profile-check')).toContainText('Uzavřený obrys 60 × 20 mm');
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
});

test(`${T} 2: Lišta s mezerou 0,5 mm – hláška s místem, Hotovo nezavře, Zavřít bez použití ano`, async ({
  page,
}) => {
  await openProfiles(page);
  const id = await profileId(page, 'Lišta – oprav mezeru');
  await page.getByTestId(`profile-item-${id}`).click();
  await page.getByTestId(`profile-edit-${id}`).click();
  await expect(page.getByTestId('profile-issue').first()).toContainText('mezera 0,5 mm');
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await page.getByTestId('editor2d-close-unused').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  const points = await page.evaluate((pid) => {
    const p = window.__bim!.model().profiles[pid]!;
    return p.shape.kind === 'drawn' ? p.shape.contour.points.length : -1;
  }, id);
  expect(points).toBe(0);
});

test(`${T} 6: parametrická Trubka – čísla v knihovně, Kreslit v Editoru 2D ji převede a otevře`, async ({
  page,
}) => {
  await openProfiles(page);
  const id = await profileId(page, 'Trubka 30 × 2');
  await page.getByTestId(`profile-item-${id}`).click();
  const d = page.getByTestId('profile-dim-d');
  await d.fill('40');
  await d.press('Enter');
  await expect(page.locator('.sd-detail')).toContainText('40 × 40 mm');
  await page.getByTestId(`profile-edit-${id}`).click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await expect(page.getByTestId('profile-check')).toContainText('otvory: 1');
});

test(`${T}: chyba uživatele 2026-12-17 – kóta nakreslená v profilu, dvojklik myší otevře číslo, 70 profil protáhne`, async ({
  page,
}) => {
  await openProfiles(page);
  const id = await profileId(page, 'Vlys 60');
  await page.getByTestId(`profile-item-${id}`).dblclick();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await page.getByTestId('editor2d-tool-draftDimAligned').click();
  await page.mouse.click(...(await atMm(page, 20, 0)));
  await page.mouse.click(...(await atMm(page, 20, -15)));
  await page.keyboard.press('Escape');
  await page.mouse.dblclick(...(await atMm(page, 30, -15)));
  await expect(page.getByTestId('value-edit')).toHaveValue('60');
  await page.keyboard.type('70'); // číslo označené: psaní ho přepíše (standard 2.6)
  await page.getByTestId('value-edit').press('Enter');
  await expect(page.getByTestId('profile-check')).toContainText('70 × 20 mm');
});
