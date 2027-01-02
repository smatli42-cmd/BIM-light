// Kóty v řezu za přepínačem koty-v-rezu (přání z praxe 2. 1. 2027): délka střechy po spádu dvěma kliky na konce a výška dna
// kaslíku; bez přepínače myš konce šikminy nenabídne.
import { expect, test, type Page } from './base.ts';
import { palTool } from './rozhrani-helpers.ts';

async function open(page: Page, flags: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?ukazka=koty-v-rezu${flags}`);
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

for (const on of [true, false])
  test(`přání z praxe 2027-01-02 / kóty v řezu 6: délka střechy po spádu myší, přepínač ${on ? 'zapnutý' : 'vypnutý'}`, async ({
    page,
  }) => {
    await open(page, on ? '&flags=koty-v-rezu' : '');
    const before = (await dims(page)).length;
    await palTool(page, 'dimension');
    await click(page, EAVE.x, EAVE.y);
    await click(page, RIDGE.x, RIDGE.y);
    await click(page, 2600, 4300);
    await page.keyboard.press('Escape');
    const made = (await dims(page)).slice(before);
    const ends = made.filter((d) => d.a.side === 'point' && d.b.side === 'point');
    expect(ends.map((d) => d.orientation)).toEqual(on ? ['aligned'] : []);
    expect(made.every((d) => on || d.a.side !== 'point')).toBe(true);
  });
