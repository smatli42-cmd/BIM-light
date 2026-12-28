// Hlídač uříznutých textů (návrh revize rozhraní R8): hlavní okno, výběr, 3D, výkres, razítko, Editor 2D a editor
// skříně na šířkách 1117, 1366 a 1920. Text se nesmí uříznout; smí se zkrátit třemi tečkami, když ho řekne bublina.
import { expect, test, type Page } from './base.ts';
import { clippedTexts } from './clipped.ts';
import { newSymbol2D, openSection } from './panel-helpers.ts';
import { openGroup, uiSize } from './rozhrani-helpers.ts';

const T = 'navrh-revize-rozhrani R8';
const SIZES = [
  { width: 1117, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
];
/** Pravý panel předělává etapa R6 – jeho texty hlídá ona. */
const RIGHT = '[data-testid="panel"]';

async function start(page: Page, query: string) {
  await page.setViewportSize(SIZES[1]!);
  await page.goto(`./?ukazka=${query}`);
  await page.waitForFunction(() => !!window.__bim);
}

/** Na každé šířce žádný uříznutý text ani bublina, která opakuje totéž dvakrát. */
async function check(page: Page) {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    // Rozložení se po změně okna ustálí až po dalším vykreslení.
    await expect
      .poll(() => clippedTexts(page, 'body', RIGHT), { message: `šířka ${size.width}` })
      .toEqual([]);
  }
  const twice = await page.evaluate(() =>
    [...document.querySelectorAll('[title]')]
      .map((e) => e.getAttribute('title') ?? '')
      .filter((t) => /^(.{4,}?)\s*[–\n]\s*\1$/.test(t.trim())),
  );
  expect(twice).toEqual([]);
}

test(`${T}: hlavní okno a vybrané okno – žádný uříznutý text`, async ({ page }) => {
  await start(page, 'dum');
  await check(page);
  await page.evaluate(() => {
    const b = window.__bim!;
    b.pickOpenings([Object.keys(b.model().openings)[0]!]);
  });
  await check(page);
});

test(`${T}: nadpisy skupin levé lišty jsou celé i ve velkém rozhraní`, async ({ page }) => {
  await start(page, 'dum');
  for (const size of ['small', 'large']) {
    await uiSize(page, size);
    await page.keyboard.press('Escape');
    await expect.poll(() => clippedTexts(page, '[data-testid="palette"]')).toEqual([]);
  }
});

test(`${T}: 3D vedle půdorysu – žádný uříznutý text`, async ({ page }) => {
  await start(page, 'dum&3d');
  await expect(page.getByTestId('view3d-scope')).toBeVisible();
  await check(page);
});

test(`${T}: výkres a razítko – žádný uříznutý text`, async ({ page }) => {
  await start(page, 'paleta-c');
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await expect(page.getByTestId('pal-group-sheet')).toBeVisible();
  await check(page);
  await openGroup(page, 'raz');
  await page.getByTestId('sheet-title-block-edit').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  await check(page);
});

test(`${T}: Editor 2D – žádný uříznutý text, názvy hladin celé`, async ({ page }) => {
  await start(page, 'paleta-c');
  await newSymbol2D(page);
  await expect(page.getByTestId('editor2d-layers')).toBeVisible();
  await check(page);
});

test(`${T}: editor skříně – žádný uříznutý text`, async ({ page }) => {
  await start(page, 'panel-skrine');
  await page.evaluate(() => {
    const b = window.__bim!;
    b.pickCabinets([Object.keys(b.model().cabinets)[0]!]);
    b.setView(0.1, 200, 500);
  });
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-main')).toBeVisible();
  await check(page);
});
