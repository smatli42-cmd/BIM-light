// Prohlížečové testy okna Editoru 2D à la AutoCAD (ED2b, docs/STAV-editor-2d.md, přepínač ed2b): paleta
// se skupinami, panely Hladiny a Vlastnosti, nová hladina jako aktuální, čára Dle hladiny, výběr typu čáry
// s náhledem v každé položce, stavová lišta bez souřadnic.
import { expect, test, type Page } from './base.ts';
import type { Model } from '@bim-light/core';
import { model } from './helpers.ts';

const T = 'STAV-editor-2d / ED2b';

async function openNewSymbol(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=ed2b');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-library2d').click();
  await page.getByTestId('library2d-new').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
}

async function clickMm(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('editor2d-canvas');
  const view = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}') as {
    s: number;
    ox: number;
    oy: number;
  };
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + view.ox + x * view.s, box.y + view.oy - y * view.s);
}

const blockItems = (m: Model) => Object.values(m.drafts).filter((d) => d.owner.kind === 'block');

test(`${T} 6: paleta Kreslit / Šrafy / Blok / Upravit / Text / Kóta, vpravo Hladiny a Vlastnosti, lišta bez x, y`, async ({
  page,
}) => {
  await openNewSymbol(page);
  for (const g of ['draw', 'hatch', 'block', 'edit', 'text', 'dim'])
    await expect(page.getByTestId(`editor2d-pal-${g}`)).toBeVisible();
  await page.getByTestId('editor2d-pal-head-edit').click();
  await expect(page.getByTestId('editor2d-tool-draftFillet')).toHaveCount(0);
  await page.getByTestId('editor2d-pal-head-edit').click();
  await expect(page.getByTestId('editor2d-tool-draftFillet')).toBeVisible();
  await expect(page.getByTestId('editor2d-layers')).toBeVisible();
  await expect(page.getByTestId('editor2d-properties')).toBeVisible();
  for (const k of ['F3', 'F7', 'F8', 'F9', 'F10', 'F11'])
    await expect(page.getByTestId(`editor2d-${k}`)).toBeVisible();
  await expect(page.getByTestId('editor2d-status')).not.toContainText(/x\s*[=:]/i);
});

test(`${T} 3, 1: nová hladina jako aktuální, červená čárkovaná; čára z palety je na ní Dle hladiny`, async ({
  page,
}) => {
  await openNewSymbol(page);
  await page.getByTestId('editor2d-layer-new').click();
  const m0 = await model(page);
  const layer = Object.values(m0.display.layers).find((l) => l.name === 'Hladina 1')!;
  await page.getByTestId(`editor2d-layer-current-${layer.id}`).click();
  await page.getByTestId(`editor2d-layer-${layer.id}`).click();
  await page.getByTestId('editor2d-layer-color').click();
  await page.getByTestId('editor2d-layer-color-opt-#d32f2f').click();
  await page.getByTestId('editor2d-layer-linetype').click();
  await page.getByTestId('editor2d-layer-linetype-opt-dashed').click();
  await expect
    .poll(async () => (await model(page)).display.layers[layer.id]?.line)
    .toEqual({ color: '#d32f2f', lineType: 'dashed' });
  await page.getByTestId('editor2d-tool-draftLine').click();
  await page.keyboard.down('Alt');
  await clickMm(page, 0, 0);
  await clickMm(page, 20, 0);
  await page.keyboard.up('Alt');
  await expect.poll(async () => blockItems(await model(page)).length).toBe(1);
  const d = blockItems(await model(page))[0]!;
  expect(d).toMatchObject({ annotationLayerId: layer.id, pen: null, color: null, lineType: null });
});

test(`${T} 5, 4: vybraná čára – Vlastnosti s typem čáry, v seznamu náhled u každé položky`, async ({
  page,
}) => {
  await openNewSymbol(page);
  await page.getByTestId('editor2d-tool-draftLine').click();
  await page.keyboard.down('Alt');
  await clickMm(page, 0, 0);
  await clickMm(page, 20, 0);
  await page.keyboard.up('Alt');
  await page.keyboard.press('Escape');
  await page.getByTestId('editor2d-tool-select').click();
  await clickMm(page, 10, 0);
  const props = page.getByTestId('editor2d-properties');
  await expect(props.getByTestId('draft-linetype')).toBeVisible();
  await props.getByTestId('draft-linetype').click();
  const list = props.getByTestId('draft-linetype-list');
  // Dle hladiny + 12 typů; každý typ má náhled čáry.
  await expect(list.getByRole('option')).toHaveCount(13);
  await expect(list.getByTestId('line-type-swatch')).toHaveCount(12);
  await list.getByTestId('draft-linetype-opt-dash-dot').click();
  await expect.poll(async () => blockItems(await model(page))[0]?.lineType).toBe('dash-dot');
});
