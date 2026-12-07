// Prohlížečové testy – okna a dveře v řezu (katalog okna-dveře 20, 2026-12-07): řez oknem ukazuje rám,
// křídlo, sklo a parapety (section.elements → fills), překlad jde změnit v info boxu typu okna (Překlad
// (řez)) a řez se přepočítá; Zpět změnu vrátí.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

interface Content {
  cut: { elementId: string; pieces: { materialId: string; bottom: number; top: number }[] }[];
  fills: { elementId: string; mark: string; parts: string[]; top: number }[];
}

const content = (page: Page, name: string) =>
  page.evaluate((n) => {
    const m = window.__bim!.model();
    const id = Object.values(m.sections).find((s) => s.name === n)!.id;
    return window.__bim!.query('section.elements', { sectionId: id }) as Content;
  }, name);

/** Výška kusu překladu (Železobeton) nad oknem v Řezu A. */
async function lintelHeight(page: Page): Promise<number> {
  const rc = await page.evaluate(
    () => Object.values(window.__bim!.model().materials).find((m) => m.name === 'Železobeton')!.id,
  );
  const c = await content(page, 'Řez A');
  const okno = c.fills.find((f) => f.parts.includes('innerSill'))!;
  const piece = c.cut.flatMap((x) => x.pieces).find((p) => p.materialId === rc && p.bottom === okno.top);
  return piece ? piece.top - piece.bottom : 0;
}

test('katalog okna-dveře 20: řez oknem a dveřmi, překlad z info boxu typu, Zpět', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rez-okno-dvere');
  await page.waitForFunction(() => !!window.__bim);
  const a = await content(page, 'Řez A');
  expect(a.fills.length).toBe(2);
  expect(a.fills.flatMap((f) => f.parts)).toEqual(
    expect.arrayContaining(['frame', 'sash', 'glass', 'innerSill', 'outerSill']),
  );
  expect(await lintelHeight(page)).toBe(250);

  // Okno v jižní stěně: výběr (pevný výřez jako helpers.open) → Typ → Překlad (řez) → výška 400.
  // Ukázka si po načtení výřez přizpůsobí – pevný výřez nastavit, až zůstane.
  await expect
    .poll(async () => {
      await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
      return page.evaluate(() => window.__bim!.scale());
    })
    .toBe(0.1);
  // Čára Řezu A vede středem okna (x = 2000) – klik o kus vedle, ať se vybere okno, ne řez.
  await clickAt(page, 2300, -230);
  await expect(page.getByTestId('sel-window')).toBeVisible();
  await page.getByTestId('window-tab-type').click();
  await page.getByText('Překlad (řez)').click();
  const height = page.locator('details', { hasText: 'Překlad (řez)' }).getByTestId('field-height');
  await height.fill('400');
  await height.press('Enter');
  await expect.poll(() => lintelHeight(page)).toBe(400);
  // Fokus je v poli formuláře (Ctrl+Z by vrátil text pole) – tlačítko Zpět spustí stejný příkaz undo.
  await page.getByTestId('undo').click();
  await expect.poll(() => lintelHeight(page)).toBe(250);

  // Okno řezu se otevře a kreslí (rám okna v řezu).
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
});
