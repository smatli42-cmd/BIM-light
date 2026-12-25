// Prohlížečové testy oken a dveří (katalog okna-dveře 21–24): nástroj Okno (Shift+O) a Dveře (Shift+D),
// info panel, editor okna (dělení sloupkem, 3D náhled) v Editoru typů.
import { expect, test } from './base.ts';
import { clickAt, model, open, room, run } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
  await room(page);
});

test.describe('okna a dveře v aplikaci', () => {
  test('katalog okna-dveře 21: Shift+O → klik na stěnu vloží okno ze šablony jako typ O1, další klik týž typ', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+O');
    await expect(page.getByTestId('infobox-title')).toHaveText('Nové okno');
    await clickAt(page, 1000, 0);
    await clickAt(page, 3000, 0);
    const m = await model(page);
    const ops = Object.values(m.openings);
    expect(ops).toHaveLength(2);
    const types = Object.values(m.windowTypes);
    expect(types.map((t) => t.mark)).toEqual(['O1']);
    expect(ops.every((o) => o.fill?.typeId === types[0]!.id)).toBe(true);
    await page.keyboard.press('Shift+D');
    await page.getByTestId('new-window-type').click();
    await page.getByTestId('new-window-type-dvere-2k').click();
    await clickAt(page, 0, 1500);
    expect(Object.values((await model(page)).windowTypes).map((t) => t.mark)).toContain('D1');
  });

  test('katalog okna-dveře 22, 23: výběr okna → panel, editor okna – Sloupek rozdělí pole, 3D náhled', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+O');
    await clickAt(page, 2000, 0);
    await page.keyboard.press('Escape');
    await clickAt(page, 2000, 0);
    // Připomínka uživatele 2026-11-30 (okna 4): nadpis info boxu je Okno, ne Otvor.
    await expect(page.getByTestId('infobox-title')).toHaveText('Okno O1');
    await page.getByTestId('window-hand-right').click();
    expect(Object.values((await model(page)).openings)[0]!.fill?.mirror).toBe(true);
    await page.keyboard.press('Control+t');
    await expect(page.getByTestId('window-grid-text')).toContainText('otvíravě-sklopné');
    await page.getByTestId('grid-tool-cols').click();
    await page.getByTestId('grid-panel-root').click();
    await expect.poll(async () => Object.values((await model(page)).windowTypes)[0]!.grid.kind).toBe('split');
    await expect(page.getByTestId('window-grid-text')).toContainText('2 díly se sloupkem');
    // Kování (doplněk uživatele 2026-11-29): okenní klika → bez kliky.
    await page.getByTestId('fp-sec-hw-head').click();
    await page.getByTestId('tf-handle-none').click();
    await expect
      .poll(async () => Object.values((await model(page)).windowTypes)[0]!.hardware.handle)
      .toBe('none');
    await page.getByTestId('type-view-d3').click();
    await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 'd3');
    await page.getByTestId('type-editor-close').click();
    await expect(page.getByTestId('type-editor-dialog')).toBeHidden();
  });

  test('připomínka uživatele 2026-11-30 (okna 7): okno v obloukové stěně – tvar parapetu v info boxu', async ({
    page,
  }) => {
    const storeyId = await page.evaluate(() => window.__bim!.storeyId());
    const typeId = await page.evaluate(() => window.__bim!.typeId('Zdivo 300'));
    const [arc] = await run(page, 'wall.create', {
      storeyId,
      typeId,
      path: { kind: 'arc', start: { x: 500, y: -500 }, end: { x: 3500, y: -500 }, bulge: 1 },
    });
    await run(page, 'window.place', { wallId: arc, template: 'okno-1k', center: { x: 2000, y: -2000 } });
    await clickAt(page, 2000, -2000);
    await page.getByTestId('fp-sec-host-head').click();
    await expect(page.getByTestId('sill-shape-outer')).toHaveValue('wall');
    await page.getByTestId('sill-shape-outer').selectOption('straight');
    const o = Object.values((await model(page)).openings)[0]!;
    expect(o.fill?.sillShape).toEqual({ outer: 'straight' });
    await expect(page.getByTestId('sill-shape-inner')).toHaveValue('wall');
  });

  test('pokyn uživatele 2026-11-30: info box okna – označení O01 (přepis, duplicita), zateplení přes rám', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+O');
    await clickAt(page, 1000, 0);
    await clickAt(page, 3000, 0);
    await page.keyboard.press('Escape');
    await clickAt(page, 3000, 0);
    await page.getByTestId('fp-sec-tag-head').click();
    await expect(page.getByTestId('window-tag')).toHaveValue('O02');
    await page.getByTestId('window-tag').fill('O07');
    await page.getByTestId('window-tag').press('Enter');
    await expect
      .poll(async () =>
        Object.values((await model(page)).openings)
          .map((o) => o.fill?.tag)
          .sort(),
      )
      .toEqual(['O01', 'O07']);
    await page.getByTestId('fp-sec-piece-head').click();
    await page.getByTestId('fp-sec-reveal-head').click();
    await page.getByTestId('window-insulation-overlap').fill('20');
    await page.getByTestId('window-insulation-overlap').press('Enter');
    await expect
      .poll(
        async () =>
          Object.values((await model(page)).openings).find((o) => o.fill?.tag === 'O07')?.fill
            ?.insulationOverlap,
      )
      .toBe(20);
  });
});
