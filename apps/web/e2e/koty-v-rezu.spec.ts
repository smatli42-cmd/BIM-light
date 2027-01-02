// Kóty v řezu (přání z praxe 2. 1. 2027): délka střechy po spádu dvěma kliky na konce.
import { readFileSync } from 'node:fs';
import { openPdf } from '../../../packages/mcp/src/pdf/read.ts';
import { expect, test, type Page } from './base.ts';
import { palTool } from './rozhrani-helpers.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=koty-v-rezu');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez podkroví').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
}

async function click(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  await page.mouse.move(box.x + v.ox + u * v.s, box.y + v.oy - z * v.s, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
}

const dims = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().sectionDims ?? {})) as Promise<
    { orientation: string; offset: number; a: { side?: string }; b: { side?: string } }[]
  >;

/** Kraje krytiny v řezu ukázky: okap a hřeben levé roviny. */
const EAVE: { x: number; y: number } = { x: 1000, y: 2542.4 };
const RIDGE: { x: number; y: number } = { x: 5500, y: 4360.5 };

test('přání z praxe 2027-01-02 / kóty v řezu 6: délka střechy po spádu myší', async ({ page }) => {
  await open(page);
  const before = (await dims(page)).length;
  await palTool(page, 'dimension');
  await click(page, EAVE.x, EAVE.y);
  await click(page, RIDGE.x, RIDGE.y);
  await click(page, 2600, 4300);
  await page.keyboard.press('Escape');
  const made = (await dims(page)).slice(before);
  const ends = made.filter((d) => d.a.side === 'point' && d.b.side === 'point');
  expect(ends.map((d) => d.orientation)).toEqual(['aligned']);
});

test('přání z praxe 2027-01-02 / kóty v řezu 7: kóty po spádu, hřebene a kaslíku jsou na výkresu i v PDF', async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const b = window.__bim!;
    b.run('sheet.create', { name: 'Kóty podkroví' });
    const id = Object.keys(b.model().sheets).at(-1)!;
    const names = ['Řez podkroví', 'Pohled na štít', 'Pohled na okap'];
    const shown = Object.values(b.model().sections).filter((s) => names.includes(s.name));
    shown.forEach((s, i) =>
      b.run('sheet.place', {
        sheetId: id,
        source: { kind: 'section', id: s.id },
        at: { x: 200, y: 90 + i * 90 },
      }),
    );
  });
  await page.getByTestId('project-menu').click();
  await page.getByTestId('export-pdf').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('pdf-run').first().click();
  const doc = await openPdf(new Uint8Array(readFileSync(await (await download).path())));
  const { items } = await (await doc.getPage(1)).getTextContent();
  const text = items.map((i) => ('str' in i ? i.str : '')).join('|');
  const plain = text.replace(/[\s\u00a0\u202f]/g, '');
  for (const value of ['4853,4', '182', '11000', '+2,825', '+4,361']) expect(plain).toContain(value);
});
