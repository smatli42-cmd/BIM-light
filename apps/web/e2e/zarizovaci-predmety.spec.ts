// Zařizovací předměty ke stěně (docs/navrh-zarizovaci-predmety.md kap. 5 a 6, etapa Z1): WC závěsné na 450 od rohu
// = ikona, druh a jedna míra; pak přepsání osy v kótě a uchycení staršího volného kusu.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';

type Item = { typeId: string; point: { x: number; y: number }; mount?: { kind: string } };
type Doc = { items: Record<string, Item>; itemTypes: Record<string, { source: { template?: string } }> };

const placed = (page: Page, template: string) =>
  page.evaluate((key) => {
    const m = window.__bim!.model() as unknown as Doc;
    const it = Object.values(m.items).find((i) => m.itemTypes[i.typeId]?.source.template === key);
    return it && { x: it.point.x, y: it.point.y, on: it.mount?.kind ?? 'free' };
  }, template);

test('navrh-zarizovaci-predmety 5 / Z1: WC osou 450 od rohu, umyvadlo 600 od něj, přepis osy a uchycení', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await page.getByTestId('tool-fixture').click();
  await page.getByTestId('fixture-zachod').click();
  await moveTo(page, 1100, 1500);
  await page.keyboard.type('450');
  await expect(page.getByTestId('fixture-axis')).toContainText('Osa od rohu vlevo: 450');
  await page.keyboard.press('Enter');
  await expect.poll(() => placed(page, 'wcWall')).toEqual({ x: 450, y: 2000, on: 'face' });

  // Nabídka se vrátila; umyvadlo se měří od osy WC.
  await page.getByTestId('fixture-umyvadlo').click();
  await moveTo(page, 1100, 1500);
  await page.keyboard.type('600');
  await page.keyboard.press('Enter');
  await expect.poll(() => placed(page, 'washbasin')).toEqual({ x: 1050, y: 2000, on: 'face' });

  await page.keyboard.press('Escape');
  await clickAt(page, 1150, 1700);
  const axis = page.getByTestId('fixture-axis-left');
  await expect(axis).toHaveValue('600');
  await axis.fill('700');
  await axis.press('Enter');
  await expect.poll(() => placed(page, 'washbasin')).toEqual({ x: 1150, y: 2000, on: 'face' });

  await clickAt(page, 300, 640);
  await page.getByTestId('fixture-attach').click();
  await expect.poll(() => placed(page, 'wc')).toEqual({ x: 0, y: 500, on: 'face' });
});
