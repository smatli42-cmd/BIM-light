// Prohlížečové testy zábradlí S3 (katalog-schodiste 29–34, 2026-12-02): nástroj Zábradlí volně a na schodiště,
// výběr klikem k madlu, info box s Kontrolou ČSN 74 3305, výška madla, Delete, Ctrl+Z, scéna zabradli.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, open, px, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

interface RailRow {
  id: string;
  heightUsed: number;
  posts: number;
  lengthPlan: number;
  segments: { kind: string; side?: string }[];
}

const railings = (page: Page) =>
  page.evaluate(() => window.__bim!.query('railing.list', {})) as Promise<RailRow[]>;

test('katalog-schodiste 30: nástroj Zábradlí volně – kliky body, Enter; výběr, výška madla, Delete, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await palTool(page, 'railing');
  await expect(page.getByTestId('railing-method')).toBeVisible();
  await clickAt(page, 0, 0);
  await clickAt(page, 3000, 0);
  await clickAt(page, 3000, 2000);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await railings(page)).length).toBe(1);
  const [r] = await railings(page);
  expect(r?.heightUsed).toBe(900);
  expect(r?.posts).toBeGreaterThanOrEqual(5);
  await page.keyboard.press('Escape');
  await clickAt(page, 1500, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().railings)).toEqual([r?.id]);
  await expect(page.getByTestId('infobox-title')).toHaveText('Zábradlí');
  await expect(page.getByTestId('railing-check-height')).toContainText('Výška madla');
  await page.getByTestId('railing-sel-height').fill('1100');
  await page.getByTestId('railing-sel-height').press('Enter');
  await expect.poll(async () => (await railings(page))[0]?.heightUsed).toBe(1100);
  await page.getByTestId('railing-delete').click();
  await expect.poll(async () => (await railings(page)).length).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await railings(page)).length).toBe(1);
});

test('katalog-schodiste 30: nástroj Zábradlí na schodiště – klik u strany přidá zábradlí na tu stranu', async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'stair.createPreset', { storeyId, shape: 'straight', origin: { x: 0, y: 0 }, width: 1000 });
  await palTool(page, 'railing');
  await page.getByTestId('railing-method-stair').click();
  // Rameno podél +x, levá strana = +y.
  await clickAt(page, 1200, 400);
  await expect.poll(async () => (await railings(page)).length).toBe(1);
  const [r] = await railings(page);
  expect(r?.segments).toEqual([expect.objectContaining({ kind: 'stair', side: 'left' })]);
});

test('katalog-schodiste 9b: scéna zabradli – tři zábradlí, lanka jednou trasou, typ v info boxu', async ({
  page,
}) => {
  await page.goto('./?ukazka=zabradli');
  await expect.poll(async () => (await railings(page)).length).toBe(3);
  const route = (await railings(page)).find((r) => r.segments.length === 2);
  expect(route?.segments.map((s) => s.kind)).toEqual(['stair', 'slab-edge']);
});

test('katalog-schodiste 32: Editor typů › Zábradlí – náhled, místo sloupku na stupni, nový typ z knihovny', async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: { x: 0, y: 0 },
    railings: 'left',
  });
  await palTool(page, 'railing');
  await page.getByTestId('railing-type-manager').click();
  await expect(page.getByTestId('type-preview')).toBeVisible();
  const post = page.getByTestId('fp-sec-post-head');
  if ((await post.getAttribute('aria-expanded')) !== 'true') await post.click();
  await page.getByTestId('railing-type-on-tread-front').click();
  const types = () => page.evaluate(() => Object.values(window.__bim!.model().railingTypes));
  await expect.poll(async () => (await types()).some((t) => t.posts.onTread === 'front')).toBe(true);
  const before = (await types()).length;
  await page.getByTestId('window-type-new').click();
  await page.getByTestId('type-template-sklo').click();
  await expect.poll(async () => (await types()).length).toBe(before + 1);
});

test('katalog-schodiste 30: úchop konce zábradlí – tažení prodlouží trasu, přesah a profil v info boxu', async ({
  page,
}) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id = ''] = await run(page, 'railing.create', {
    storeyId,
    segments: [
      {
        kind: 'free',
        points: [
          { x: 0, y: 0 },
          { x: 2000, y: 0 },
        ],
      },
    ],
  });
  await clickAt(page, 1000, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().railings)).toEqual([id]);
  await dragPx(page, await px(page, 2000, 0), await px(page, 2500, 0));
  await expect.poll(async () => (await railings(page))[0]?.lengthPlan).toBe(2500);
  await page.getByTestId('railing-sel-ext-end').fill('200');
  await page.getByTestId('railing-sel-ext-end').press('Enter');
  await expect
    .poll(() => page.evaluate((rid) => window.__bim!.model().railings[rid]?.extensionEnd, id))
    .toBe(200);
  await page.getByTestId('ib-type').click();
  await page.getByTestId('railing-type-profile').selectOption('wood-rect');
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.values(window.__bim!.model().railingTypes).some((t) => t.topRail.profile === 'wood-rect'),
      ),
    )
    .toBe(true);
});
