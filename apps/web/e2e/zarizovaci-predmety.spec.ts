// Zařizovací předměty ke stěně (docs/navrh-zarizovaci-predmety.md kap. 5 a 6, etapy Z1 až Z5): WC závěsné na 450 od rohu
// = ikona, druh a jedna míra; pak přepsání osy v kótě a uchycení staršího volného kusu; sprcha
// dvěma kliknutími do rohu; kóty a výkres koupelny z panelu místnosti; předstěna.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';

type Item = { typeId: string; point: { x: number; y: number }; mount?: { kind: string } };
type Doc = { items: Record<string, Item>; itemTypes: Record<string, { source: { template?: string } }> };

const placed = (page: Page, template: string) =>
  page.evaluate((key) => {
    const m = window.__bim!.model() as unknown as Doc;
    // Poslední vložený: hotová koupelna vpravo má tytéž předměty.
    const it = Object.values(m.items)
      .filter((i) => m.itemTypes[i.typeId]?.source.template === key)
      .at(-1);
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

test('navrh-zarizovaci-predmety 5 / Z2: sprcha do rohu = 2 kliknutí, v pravém rohu zrcadlově, dveře v panelu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await page.getByTestId('tool-fixture').click();
  await page.getByTestId('fixture-sprcha').click();
  await clickAt(page, 2800, 1900);
  await expect.poll(() => placed(page, 'shower')).toEqual({ x: 2550, y: 2000, on: 'face' });

  await page.keyboard.press('Escape');
  await clickAt(page, 2550, 1300);
  await expect(page.getByTestId('cm-title')).toHaveText('Sprcha se žlabem');
  await page.getByTestId('cm-item-param-pane-S dveřmi').click();
  await expect(page.getByTestId('cm-item-param-door')).toHaveValue('600');
  await page.getByTestId('fixture-kind-showerTray').click();
  await expect.poll(() => placed(page, 'showerTray')).toEqual({ x: 2550, y: 2000, on: 'face' });
});

test('navrh-zarizovaci-predmety 8 / Z3: klik na popisek koupelny, kóty vypnout a zapnout, Výkres koupelny jedním kliknutím', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await clickAt(page, 4800, 980);
  const dims = page.getByTestId('fixture-dims');
  await expect(dims).toHaveAttribute('aria-pressed', 'true');
  await dims.click();
  await expect(dims).toHaveAttribute('aria-pressed', 'false');
  await dims.click();
  await expect(dims).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('fixture-drawing').click();
  await expect(page.getByTestId('elevation-fixtures')).toHaveValue('outlets');
});

test('navrh-zarizovaci-predmety 8 / Z3: po otevření výkresu koupelny není nic schované pod lištou nástrojů', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await clickAt(page, 4800, 980);
  await page.getByTestId('fixture-drawing').click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect(canvas).toHaveAttribute('data-primitives', /[1-9]/);
  // Barvy plátna v pruhu pod lištou a v celé šířce: pod lištou je jen papír.
  const colors = await canvas.evaluate((c: HTMLCanvasElement) => {
    const k = c.width / c.getBoundingClientRect().width;
    const bar = c.parentElement!.querySelector('.elev-tools')!.getBoundingClientRect();
    const count = (width: number) => {
      const px = new Uint32Array(c.getContext('2d')!.getImageData(0, 0, width, c.height).data.buffer);
      return new Set(px).size;
    };
    return [count(Math.round((bar.right - c.getBoundingClientRect().left) * k)), count(c.width)];
  });
  expect(colors[0]).toBe(1);
  expect(colors[1]).toBeGreaterThan(1);
});

test('navrh-zarizovaci-predmety 5 / Z4: předstěna vyplní mezeru dvěma kliknutími, WC k ní 450 od kraje, hloubka v panelu', async ({
  page,
}) => {
  const fronts = () =>
    page.evaluate(() => {
      type W = { front?: object; path: { start: { x: number }; end: { x: number } } };
      const m = window.__bim!.model() as unknown as { elements: Record<string, W> };
      const w = Object.values(m.elements).filter((x) => x.front);
      return w.map((x) => [x.path.start.x, x.path.end.x].map(Math.round).sort((a, b) => a - b));
    });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await page.getByTestId('tool-fixture').click();
  await page.getByTestId('fixture-wallFront').click();
  await clickAt(page, 1100, 1700);
  await expect.poll(fronts).toContainEqual([0, 3000]);

  await page.getByTestId('fixture-zachod').click();
  await moveTo(page, 1100, 1500);
  await page.keyboard.type('450');
  await page.keyboard.press('Enter');
  await expect.poll(() => placed(page, 'wcWall')).toEqual({ x: 450, y: 1800, on: 'face' });

  await page.keyboard.press('Escape');
  await clickAt(page, 1500, 1900);
  const depth = page.getByTestId('front-depth');
  await expect(depth).toHaveValue('200');
  await depth.fill('160');
  await depth.press('Enter');
  await expect.poll(() => placed(page, 'wcWall')).toEqual({ x: 450, y: 1840, on: 'face' });
});

test('navrh-zarizovaci-predmety 5 / Z5: rohová vana dosedne do rohu, v panelu přepnutá na volnou', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await page.getByTestId('tool-fixture').click();
  await page.getByTestId('fixture-vana').click();
  await page.getByTestId('fixture-kind-bathtubCorner').click();
  await clickAt(page, 700, 1900);
  await expect.poll(() => placed(page, 'bathtubCorner')).toEqual({ x: 700, y: 2000, on: 'face' });
  await page.keyboard.press('Escape');
  await clickAt(page, 700, 1000);
  await expect(page.getByTestId('cm-title')).toHaveText('Vana rohová');
  await page.getByTestId('fixture-kind-bathtubFree').click();
  await expect.poll(() => placed(page, 'bathtubFree').then((v) => v?.on)).toBe('face');
});

test('navrh-zarizovaci-predmety 6 / Z6: štítky z panelu místnosti, výpis se značkou, legenda a výrobek', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=zarizovaci-predmety&ukazka=koupelna-osa');
  await page.getByTestId('tool-fixture').waitFor();
  const seed = await page.evaluate(() => {
    const m = window.__bim!.model() as unknown as {
      rooms: Record<
        string,
        { name: string; seed: { x: number; y: number }; stampAt?: { x: number; y: number } }
      >;
    };
    const r = Object.values(m.rooms).find((x) => x.name === 'Koupelna 2')!;
    return r.stampAt ?? r.seed;
  });
  await clickAt(page, seed.x, seed.y);
  const tags = page.getByTestId('fixture-tags');
  await tags.click();
  await expect(tags).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('fixture-list').click();
  const table = page.getByTestId('schedule-table');
  await expect(page.getByTestId('schedule-picture-head')).toHaveText('Značka');
  await expect(table.getByRole('row').filter({ hasText: 'U1' })).toContainText('S, T, K DN 40');
  await expect(table.locator('td.pic canvas, td.pic svg, td.pic img').first()).toBeVisible();
});
