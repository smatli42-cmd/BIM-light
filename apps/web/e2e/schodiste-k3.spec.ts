// Prohlížečové testy etapy K3 (navrh-schodiste-ai-2 tabulka etap K3): Kontrola hlásí kolizi se stěnou a prostor
// dveří s opravami (klik na opravu, Ctrl+Z); Atyp stupně v info boxu – rozšíření a zaoblení prvního stupně,
// obrys z kostry; tvar z 2D kresby v ukázce schodiste-atyp.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const N = 'navrh-schodiste-ai-2 K3';

async function openScene(page: Page, key: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?ukazka=${key}`);
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.12, 300, 800));
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().stairs)[0]!);
  return id;
}

const stair = (page: Page, id: string) => page.evaluate((sid) => window.__bim!.model().stairs[sid]!, id);

test(`${N} kolize: Kontrola hlásí stěnu a dveře, oprava posune schodiště, Ctrl+Z vrátí`, async ({ page }) => {
  const id = await openScene(page, 'schodiste-kolize');
  await clickAt(page, 2200, 2700);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await expect(page.getByTestId('stair-check-clash')).toContainText('zasahuje do stěny');
  await expect(page.getByTestId('stair-check-door')).toContainText('v prostoru');
  const before = (await stair(page, id)).footprint;
  await page.getByTestId('stair-fix-clash-1').click();
  await expect.poll(async () => (await stair(page, id)).footprint).not.toEqual(before);
  await expect(page.getByTestId('stair-check-clash')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stair(page, id)).footprint).toEqual(before);
});

test(`${N} atyp: rozšíření a zaoblení prvního stupně, obrys z kostry, tvar z kresby`, async ({ page }) => {
  const id = await openScene(page, 'schodiste-atyp');
  await clickAt(page, 500, 2700);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  const box = page.getByTestId('stair-step');
  await expect(box.getByTestId('stair-step-lock')).toBeChecked();
  await box.getByTestId('stair-step-reset').click();
  await expect.poll(async () => (await stair(page, id)).steps['1']?.outline ?? null).toBeNull();
  await box.getByTestId('field-right').fill('300');
  await box.getByTestId('field-right').press('Enter');
  await expect.poll(async () => (await stair(page, id)).steps['1']?.outline?.length ?? 0).toBe(4);
  await box.getByTestId('field-round').fill('200');
  await box.getByTestId('field-round').press('Enter');
  await expect.poll(async () => (await stair(page, id)).steps['1']?.outline?.length ?? 0).toBeGreaterThan(6);
  // Tvar z 2D kresby (leží nad stupněm 1).
  const shape = await page.evaluate(() => Object.keys(window.__bim!.model().drafts)[0]!);
  await box.getByTestId('stair-step-shape').selectOption(shape);
  await expect.poll(async () => (await stair(page, id)).steps['1']?.shapeId).toBe(shape);
});

test(`${N}b podlahy: Kontrola ukáže hrubý první a poslední stupeň; odškrtnutí „podle skladby“ = nález s opravou`, async ({
  page,
}) => {
  const id = await openScene(page, 'schodiste-navrh');
  const where = await page.evaluate((sid) => {
    const s = window.__bim!.model().stairs[sid]!;
    const z = s.footprint[0]!;
    const p = z.kind === 'flight' ? z.left[0]! : { x: 0, y: 0 };
    const q = z.kind === 'flight' ? z.right[1]! : { x: 0, y: 0 };
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }, id);
  await clickAt(page, where.x, where.y);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await expect(page.getByTestId('stair-check-floors')).toContainText(
    'první stupeň nosné konstrukce vyšší o 110',
  );
  await page.getByTestId('ib-type').click();
  const auto = page.getByTestId('stair-part-body-foot').getByTestId('field-auto');
  await expect(auto).toBeChecked();
  await auto.uncheck();
  await page.getByTestId('ib-instance').click();
  await expect(page.getByTestId('stair-fix-floors-1')).toBeVisible();
  await page.getByTestId('stair-fix-floors-1').click();
  await expect(page.getByTestId('stair-fix-floors-1')).toHaveCount(0);
});
