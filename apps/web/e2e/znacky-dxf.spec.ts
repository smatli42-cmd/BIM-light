// Import DXF do knihovny značek (docs/navrh-znacky-2d.md 9.1 a 9.3, etapa Z4, ?flags=znacky-dxf): dialog
// s náhledem, bloky → značky, velikost, čáry a barvy, chybný soubor.
import type { Page } from '@playwright/test';
import { expect, test } from './base.ts';

const T = 'navrh-znacky-2d / Z4';

const open = async (page: Page, flags = '&flags=znacky-dxf') => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  await page.goto(`./?ukazka=znacky-dxf${flags}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-library').click();
};
const names = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().blocks).map((b) => b.name));

const pick = async (page: Page, name: string, body: string | Buffer) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('lib-dxf').click();
  await (await chooser).setFiles({ name, mimeType: 'application/dxf', buffer: Buffer.from(body) });
};
const circle = (r: number, head = '') =>
  `${head}0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\nOBRYS\n62\n1\n10\n0\n20\n0\n40\n${r}\n0\nENDSEC\n0\nEOF\n`;

test(`${T} 9.1: knihovna výrobce – zaškrtnuté bloky, náhled, import založí značky v kategorii`, async ({
  page,
}, info) => {
  await open(page);
  await page.getByTestId('lib-dxf-sample').click();
  await expect(page.getByTestId('dxf-import')).toBeVisible();
  await expect(page.getByTestId('dxf-sources').locator('input:checked')).toHaveCount(5);
  await expect(page.getByTestId('dxf-size')).toContainText('360 × 680 mm');
  await expect(page.getByTestId('dxf-skipped')).toContainText('vypnutá hladina POPIS 1');
  await info.attach('dialog', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByTestId('dxf-category').selectOption({ label: 'Zařizovací 2D' });
  await page.getByTestId('dxf-src-Muž – zepředu').locator('input').click();
  const before = (await names(page)).length;
  await page.getByTestId('dxf-ok').click();
  await expect(page.getByTestId('dxf-import')).toHaveCount(0);
  expect(await names(page)).toHaveLength(before + 4);
  await expect(page.getByTestId('lib-cat-sc-sanitary-2d')).toHaveAttribute('aria-pressed', 'true');
});

test(`${T} 9.3: jedna značka – šířka, tloušťka a barva hladiny se propíšou do značky`, async ({
  page,
}, info) => {
  await open(page);
  await pick(page, 'Kolo.dxf', circle(300));
  await expect(page.getByTestId('dxf-name')).toHaveValue('Kolo');
  await expect(page.getByTestId('dxf-size')).toContainText('600 × 600 mm');
  await page.getByTestId('dxf-width').fill('450');
  await page.getByTestId('dxf-width').press('Enter');
  await expect(page.getByTestId('dxf-size')).toContainText('450 × 450 mm');
  await page.getByTestId('dxf-pen-0').click();
  await info.attach('vyber-pera', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByTestId('dxf-pen-0-opt-5').click();
  await page.getByTestId('dxf-black').check();
  await page.getByTestId('dxf-ok').click();
  const draft = await page.evaluate(() => {
    const m = window.__bim!.model();
    const b = Object.values(m.blocks).find((x) => x.name === 'Kolo');
    const d = Object.values(m.drafts).find((x) => x.owner.kind === 'block' && x.owner.blockId === b?.id);
    return d && { pen: d.pen, color: d.color, shape: d.shape };
  });
  expect(draft).toMatchObject({ pen: 5, color: '#000000', shape: { kind: 'circle', radius: 225 } });
});

test(`${T} 9.1: DWG a poškozený soubor ukážou důvod, dialog se neotevře`, async ({ page }, info) => {
  await open(page);
  await pick(page, 'wc.dwg', 'AC1032\0\0\0\0');
  await expect(page.getByText(/Soubor je DWG/)).toBeVisible();
  await info.attach('hlaska', { body: await page.screenshot(), contentType: 'image/png' });
  await pick(page, 'wc.dxf', '0\nSECTION\n2\nENTITIES\nnesmysl\n');
  await expect(page.getByText(/poškozený/)).toBeVisible();
  await expect(page.getByTestId('dxf-import')).toHaveCount(0);
});

test(`${T}: bez přepínače je Importovat DXF… neaktivní`, async ({ page }) => {
  await open(page, '');
  await expect(page.getByTestId('lib-dxf')).toBeDisabled();
});
