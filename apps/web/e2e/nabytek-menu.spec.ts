// Prohlížečový test levého panelu nábytku (docs/maketa-menu-nabytku.md, etapa 1): obrázek →
// náhled → klik na místo → nová věc je vybraná, skutečnou myší; zpět a vpřed; výběr zúží nabídku.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku';

async function openEditor(page: Page) {
  await openFlag(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 2400, height: 2200, depth: 600 };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await clickAt(page, 1200, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  return id as string;
}

async function clickFront(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
}

/** Boky a příčky (x), police (x, délka, z) a počet tyčí skříně. */
const facts = (page: Page, id: string) =>
  page.evaluate((cid) => {
    const c = window.__bim!.model().cabinets[cid]!;
    const rails = JSON.stringify(c.spaces ?? {}).match(/"kind":"fixed"/g)?.length ?? 0;
    return {
      sides: c.boards.filter((b) => b.orientation === 'side').length,
      shelves: c.boards
        .filter((b) => b.role.startsWith('shelf'))
        .map((b) => ({ x: Math.round(b.x), length: Math.round(b.length), z: Math.round(b.z) })),
      rails,
    };
  }, id);

test(`${T} 1.3: skříň se třemi poli, deska vlevo od příčky, police v části šířky, dvě tyče, zpět a vpřed`, async ({
  page,
}) => {
  const id = await openEditor(page);
  const tap = (testid: string) => page.getByTestId(testid).click();
  const title = page.getByTestId('cm-title');

  await tap('cm-group-vnitrek');
  await tap('cm-fn-vice');
  await expect(page.getByTestId('cm-tool')).toBeVisible();
  await clickFront(page, 1200, 1300);
  expect((await facts(page, id)).sides).toBe(4);
  await expect(page.getByTestId('cm-tool')).toBeHidden();
  await expect(title).toHaveText('Příčka');

  // Vybraná je pravá příčka: deska vlevo patří do prostředního pole.
  await tap('cm-fn-policeL');
  await clickFront(page, 1200, 900);
  const one = (await facts(page, id)).shelves;
  expect(one).toHaveLength(1);
  expect(one[0]!.x).toBe(812);
  // Jeden bod obrazovky je asi 7 mm.
  expect(Math.abs(one[0]!.z - 891)).toBeLessThan(8);
  await expect(title).toHaveText('Police pevná');

  // Prázdné levé pole: police v části šířky.
  await clickFront(page, 400, 1700);
  await expect(title).toHaveText(/^Přihrádka/);
  await tap('cm-fn-policeCast');
  await clickFront(page, 300, 700);
  const two = (await facts(page, id)).shelves;
  expect(two).toHaveLength(2);
  expect(two.some((b) => b.length < 700)).toBe(true);

  // Pravé pole: dvě tyče nad sebou.
  await clickFront(page, 2000, 1700);
  await tap('cm-place-tyc2');
  await clickFront(page, 2000, 1500);
  await expect(title).toHaveText('Šatní tyč');
  const done = await facts(page, id);
  expect(done.rails).toBe(2);

  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z');
  await expect.poll(async () => (await facts(page, id)).sides).toBe(2);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+y');
  await expect.poll(() => facts(page, id)).toEqual(done);
});

test(`${T} 1.2: Esc vypne nástroj, zavře stránku a zruší výběr; paleta zkratek zapne týž nástroj`, async ({
  page,
}) => {
  await openEditor(page);
  await clickFront(page, 1200, 1300);
  await expect(page.getByTestId('cm-title')).toHaveText('Přihrádka');
  await page.getByTestId('cm-group-cela').click();
  // Kóta čeká na klik do kresby; věci dovnitř se vkládají hned (nabytek-rychle-skladani.spec.ts).
  await page.getByTestId('cm-pal-kota').click();
  await expect(page.getByTestId('cm-tool')).toBeVisible();
  await expect(page.getByTestId('cm-pal-kota')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-tool')).toBeHidden();
  await expect(page.getByTestId('cm-back')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-back')).toBeHidden();
  await expect(page.getByTestId('cm-crumb')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-group-vnitrek')).toBeVisible();
});
