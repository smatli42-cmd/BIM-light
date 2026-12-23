// Prohlížečové testy typu vikýře (etapa 1 návrhu vikýře, 2026-12-01): info box vybraného vikýře ukáže typ,
// Upravit typ vikýře… otevře Editor typů › Vikýře, změna střechy typu přestaví vikýř, Duplikovat a přepnutí
// typu v info boxu.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';

interface Row {
  parts: Record<string, string>;
  settings: { typeId: string };
}

const dormer = async (page: Page) =>
  ((await page.evaluate(() => window.__bim!.query('dormer.list', {}))) as Row[])[0];
const roofType = (page: Page, id: string) =>
  page.evaluate((i) => window.__bim!.model().elements[i]?.typeId, id);

async function openSection(page: Page, name: string) {
  const head = page.getByTestId(`fp-sec-${name}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

test('navrh-vikyre / etapa 1: typ vikýře v info boxu a v Editoru typů', async ({ page }) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const types = await page.evaluate(() => Object.values(window.__bim!.model().roofTypes));
  const r1 = types.find((t) => t.mark === 'R1')!.id;
  const r2 = types.find((t) => t.mark === 'R2')!.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  const [roofId] = await run(page, 'roof.create', {
    storeyId,
    typeId: r1,
    rect,
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  await run(page, 'dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 });
  const d = (await dormer(page))!;
  // Výběr čela → info box: typ vikýře V1 a tlačítko do Editoru typů.
  await clickAt(page, 3900, 700);
  await expect(page.getByTestId('dormer-info')).toBeVisible();
  await expect(page.getByTestId('dormer-typeId')).toHaveValue(d.settings.typeId);
  await page.getByTestId('dormer-type-edit').click();
  await expect(page.getByTestId('type-mark')).toHaveValue('V1');
  await openSection(page, 'walls');
  const front = page.getByTestId('fp-sec-walls').getByTestId('dormer-front');
  await expect(front).toContainText('mm');
  // Střecha typu R2 → střecha vikýře se přestaví.
  expect(await roofType(page, d.parts['roof']!)).toBe(r1);
  await openSection(page, 'roof');
  await page.getByTestId('dormer-roof-own').getByText('vlastní').click();
  await page.getByTestId('dormer-roof-pick').click();
  await page.getByTestId('dormer-roof-R2').click();
  await expect.poll(() => roofType(page, d.parts['roof']!)).toBe(r2);
  // Duplikovat → V2; jediný použitý typ smazat nejde.
  await page.getByTestId('type-more').click();
  await expect(page.getByTestId('type-delete')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('window-type-duplicate').click();
  await expect(page.getByTestId('type-mark')).toHaveValue('V2');
  await openSection(page, 'roof');
  await page.getByTestId('dormer-roof-own').getByText('jako hlavní').click();
  await page.getByTestId('type-editor-close').click();
  // Přepnutí typu v info boxu: střecha jako hlavní (R1).
  const v2 = await page.evaluate(
    () => Object.values(window.__bim!.model().dormerTypes).find((t) => t.mark === 'V2')!.id,
  );
  await page.getByTestId('dormer-typeId').selectOption(v2);
  await expect.poll(async () => (await dormer(page))?.settings.typeId).toBe(v2);
  await expect.poll(() => roofType(page, d.parts['roof']!)).toBe(r1);
});
