// Prohlížečové testy (hlášení uživatele 2026-11-28: „střechy nejsou v editoru typů a střechy nejde vybrat
// v řezu“): klik na proříznutou střechu v okně řezu ji vybere (vaznice v rovině řezu má přednost, Tab),
// info box → Upravit v editoru typů… → záložka Střechy: vrstvy, duplikovat, smazat. Scéna strechy-typy-rez.
import { expect, test, type Page } from '@playwright/test';

async function click(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  await page.mouse.move(box.x + v.ox + u * v.s, box.y + v.oy - z * v.s, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
}

const sel = (page: Page) => page.evaluate(() => window.__bim!.selection());
const ids = (page: Page) =>
  page.evaluate(() => {
    const els = Object.values(window.__bim!.model().elements);
    return {
      roof: els.find((e) => e.category === 'roof')!.id,
      beam: els.find((e) => e.category === 'beam')!.id,
    };
  });
// Vaznice v y = 1000 (Řez A: u = y + 2000) ve výšce 1000 + 1300 · tg 40° + 120.
const Z = 1000 + 1300 * Math.tan((40 * Math.PI) / 180) + 120;

async function openSection(page: Page, name: string) {
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-section-${name}`).click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strechy-typy-rez');
  await page.waitForFunction(() => !!window.__bim);
});

test('výběr v řezu: klik na střechu ji vybere, vaznice má přednost, Tab, Del smaže', async ({ page }) => {
  await openSection(page, 'Řez A');
  const { roof, beam } = await ids(page);
  await click(page, 3000, Z);
  await expect.poll(async () => (await sel(page)).beams).toEqual([beam]);
  await page.keyboard.press('Tab');
  // Tab jen zvýrazní kandidáta (Revit), vybere se klikem (pravidla-interakce: Výběr – Tab).
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await sel(page)).roofs).toEqual([roof]);
  await expect(page.getByTestId('sel-roof')).toBeVisible();
  // Kus krokví mimo vaznici (u = 5000 → y = 3000) vybere rovnou střechu.
  await page.keyboard.press('Escape');
  await click(page, 5000, 1000 + 3300 * Math.tan((40 * Math.PI) / 180) + 150);
  await expect.poll(async () => (await sel(page)).roofs).toEqual([roof]);
  await page.keyboard.press('Delete');
  await expect.poll(() => page.evaluate((id) => !!window.__bim!.model().elements[id], roof)).toBe(false);
});

test('výběr v řezu: rovina střechy za rovinou řezu (Řez B před domem) jde vybrat', async ({ page }) => {
  await openSection(page, 'Řez B');
  const { roof } = await ids(page);
  // u = x + 1000, nad nadezdívkou 1000.
  await click(page, 6000, 2500);
  await expect.poll(async () => (await sel(page)).roofs).toEqual([roof]);
});

test('editor typů → Střechy: z info boxu, vrstvy shora dolů, tloušťka, duplikovat, smazat nepoužitý', async ({
  page,
}) => {
  await openSection(page, 'Řez A');
  await click(page, 5000, 1000 + 3300 * Math.tan((40 * Math.PI) / 180) + 150);
  await page.getByTestId('open-roof-type-editor').click();
  await expect(page.getByTestId('type-kind-roofs')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('type-name')).toHaveValue('Šikmá střecha, krokve 240');
  await expect(page.getByTestId('roof-types')).toContainText('R1');
  await expect(page.getByTestId('roof-preview').getByTestId('type-preview')).toBeVisible();
  const total = page.getByTestId('type-total');
  await expect(total).toContainText('365 mm');
  // Krytina (vrstva 6 odspodu) je v tabulce první.
  await expect(page.locator('[data-testid^=type-layer-]').first()).toHaveAttribute(
    'data-testid',
    'type-layer-6',
  );
  const rafters = page.getByTestId('type-layer-2').getByTestId('field-thickness');
  await rafters.fill('260');
  await rafters.press('Enter');
  await expect(total).toContainText('385 mm');
  await expect(page.getByTestId('type-delete')).toBeDisabled();
  await page.getByTestId('type-duplicate').click();
  await expect(page.getByTestId('type-name')).toHaveValue('Šikmá střecha, krokve 240 (2)');
  await page.getByTestId('type-delete').click();
  await expect(page.getByTestId('roof-types')).not.toContainText('krokve 240 (2)');
});
