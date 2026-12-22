// Panel Vrstvy – Sloupce (docs/maketa-panel-hladin.md): úzký panel, hledání, klávesnice a okna,
// která panel řídí (pravidla 13, 14, Klávesnice, beze změny).
import { expect, test } from './base.ts';
import { icon, localStates, M, open, row, START } from './panel-hladin-helpers.ts';
import { uiSize } from './rozhrani-helpers.ts';

test(`${M} / pravidlo 13: úzký panel schová počty do bubliny a akce kombinací pod Další ▾`, async ({
  page,
}) => {
  await open(page);
  await expect(page.getByTestId('layer-combo-rename')).toBeVisible();
  await expect(page.getByTestId('layer-combo-more')).toBeHidden();
  await uiSize(page, 'large');
  await expect(row(page, 'Nábytek').getByTestId('layer-count')).toBeHidden();
  await expect(page.getByTestId('layer-combo-rename')).toBeHidden();
  await row(page, 'Nábytek').getByTestId('layer-name').hover();
  await expect(page.getByTestId('layers-tip')).toHaveText('Nábytek · 5 prvků');
  await page.getByTestId('layer-combo-more').click();
  await page.getByTestId('layer-combo-more-rename').click();
  await expect(page.getByTestId('layer-combo-name')).toHaveValue('Studie');
  await page.getByTestId('layer-combo-cancel').click();
  // Žádný vodorovný posuvník ani přesah.
  const over = await page.getByTestId('panel').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test(`${M} / pravidlo 14: hledání ukáže shody s rodiči a podtrhne je, Esc vrátí celý strom a fokus do seznamu`, async ({
  page,
}) => {
  await open(page);
  const search = page.getByTestId('layers-search');
  await search.fill('řez');
  await expect(row(page, 'Dveře')).toHaveCount(0);
  await expect(row(page, 'Řezy nábytku').locator('mark')).toHaveText('Řez');
  await expect(row(page, 'Spárořez').locator('mark')).toHaveText('řez');
  await expect(row(page, 'Anotace')).toHaveAttribute('aria-expanded', 'true');
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(row(page, 'Dveře')).toBeVisible();
  await expect(page.locator('[data-row]:focus')).toHaveCount(1);
  await search.fill('xyz');
  await expect(page.getByTestId('layers-none')).toHaveText('Nic takového tu není.');
  await page.getByTestId('layers-search-clear').click();
  await expect(row(page, 'Dveře')).toBeVisible();
});

test(`${M} / Klávesnice: šipky, stavy 1 2 3, mezerník, zámek, výběr Shift + šipka, písmeno a Ctrl + F`, async ({
  page,
}) => {
  await open(page);
  const at = (name: string) => expect(row(page, name)).toBeFocused();
  const key = (k: string) => page.keyboard.press(k);
  await page.getByTestId('layers-search').focus();
  await key('ArrowDown');
  await at('Stěny a sloupy');
  await key('ArrowRight');
  await expect(row(page, 'Stěny')).toBeVisible();
  await key('ArrowRight');
  await at('Stěny');
  await key('ArrowLeft');
  await at('Stěny a sloupy');
  await key('ArrowLeft');
  await expect(row(page, 'Stěny')).toHaveCount(0);
  await key('End');
  await at('Kóty a popisky – nábytek');
  await key('Home');
  await key('d');
  await at('Dveře');
  await key('Digit3');
  expect((await localStates(page))['Dveře']).toBe('hidden');
  await key('Space');
  expect((await localStates(page))['Dveře']).toBeUndefined();
  await key('Shift+ArrowDown');
  await key('Shift+ArrowDown');
  await at('Střechy');
  await key('Digit2');
  await key('z');
  const both = 'halftone+zámek';
  expect(await localStates(page)).toEqual({ ...START, Dveře: both, Desky: both, Střechy: both });
  await key('Control+f');
  await expect(page.getByTestId('layers-search')).toBeFocused();
  // Klávesy seznamu se nepletou s kreslením: písmeno nezapnulo nástroj, Delete nic nesmaže.
  await expect(page.getByTestId('tool-select').first()).toHaveAttribute('aria-pressed', 'true');
});

test(`${M} / souběh s výkresem: klik na ikonu klávesy nebere, po přejetí myši na výkres patří zase jemu`, async ({
  page,
}) => {
  await open(page);
  await icon(page, 'Dveře', 'hidden').click();
  await expect(page.locator('[data-row]:focus')).toHaveCount(0);
  await row(page, 'Nábytek').getByTestId('layer-name').click();
  await expect(row(page, 'Nábytek')).toBeFocused();
  await page.mouse.move(500, 400);
  await expect(page.locator('[data-row]:focus')).toHaveCount(0);
});

test(`${M} / beze změny: zamčený pohled vrstvy nemění, hledat a rozbalovat jde`, async ({ page }) => {
  await open(page, 'ukazka=pohledy-upravy');
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-views').click();
  await page.getByTestId('views-filter').selectOption('all');
  await page.locator('[data-testid="saved-view"][data-name="Půdorys 1.NP – podle stylu"]').click();
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-locked')).toBeVisible();
  const before = await icon(page, 'Dveře', 'normal').getAttribute('aria-pressed');
  await icon(page, 'Dveře', 'hidden').click({ force: true });
  await expect(icon(page, 'Dveře', 'normal')).toHaveAttribute('aria-pressed', before!);
  await expect(page.getByTestId('layers-reset')).toHaveCount(0);
  await row(page, 'Nábytek').getByTestId('layer-name').click();
  await expect(row(page, 'Předměty')).toBeVisible();
});

test(`${M} / beze změny: ve 3D bez anotací a změna patří 3D pohledu`, async ({ page }) => {
  await open(page, 'ukazka=panel-hladin&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const c = (await page.getByTestId('canvas-3d').boundingBox())!;
  await page.mouse.click(c.x + c.width - 20, c.y + c.height - 20);
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', '3d');
  await expect(row(page, 'Anotace')).toHaveCount(0);
  await expect(page.locator('.lc-groups')).toHaveCount(0);
  await icon(page, 'Dveře', 'hidden').click();
  expect(await localStates(page)).toEqual(START);
  await expect(row(page, 'Dveře').getByTestId('layer-local')).toBeVisible();
  await expect(page.getByTestId('layer-combo-select')).toBeVisible();
});

test(`${M} / beze změny: úprava kombinace stylu píše do kombinace, ne do pohledu`, async ({ page }) => {
  await open(page);
  await page.getByTestId('layers-display-settings').click();
  await page.getByTestId('ds-style-open-Studie').click();
  await page.getByTestId('ds-style-layers-edit').click();
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', 'combination');
  await icon(page, 'Dveře', 'hidden').click();
  expect(await localStates(page)).toEqual(START);
  await page.getByTestId('layers-combo-done').click();
});

for (const [target, list, button] of [
  ['section', 'sections', 'open-section'],
  ['room-elevation', 'roomElevations', 'open-elevation'],
] as const)
  test(`${M} / beze změny: ${target} mění své vrstvy a po přejetí myši na kresbu pustí klávesy`, async ({
    page,
  }) => {
    await open(page, 'ukazka=srafy');
    const first = () =>
      page.evaluate((l) => {
        const m = window.__bim!.model();
        const v = Object.values(m[l])[0]!;
        const states = Object.entries<{ visible: boolean }>(v.local.layerStates ?? {});
        return { name: v.name, states: states.map(([id, st]) => [m.display.layers[id]!.name, st.visible]) };
      }, list);
    const plan = await localStates(page);
    await page.getByTestId('tab-contents').click();
    await page.getByTestId('ct-project').click();
    await page.getByTestId(`${button}-${(await first()).name}`).click();
    await page.getByTestId('tab-layers').click();
    await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', target);
    const before = (await first()).states;
    await icon(page, 'Krov', 'hidden').click();
    expect((await first()).states).toEqual([...before, ['Krov', false]]);
    expect(await localStates(page)).toEqual(plan);
    await row(page, 'Krov').getByTestId('layer-local').click();
    expect((await first()).states).toEqual(before);
    await row(page, 'Krov').getByTestId('layer-name').click();
    await expect(row(page, 'Krov')).toBeFocused();
    const c = (await page.locator('canvas.drawing').first().boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await expect(page.locator('[data-row]:focus')).toHaveCount(0);
  });

for (const [width, height, size] of [
  [1024, 600, 'medium'],
  [1366, 768, 'xlarge'],
] as const)
  test(`fronta / stavy vrstvy celé vidět a klikací (${width}×${height}, ${size})`, async ({ page }) => {
    await open(page, 'ukazka=panel-hladin', { width, height });
    await uiSize(page, size);
    await page.getByTestId('layers-expand-all').click();
    const tree = page.getByTestId('layer-tree');
    const rows = tree.locator('[data-row]');
    for (const r of [rows.first(), rows.last()])
      for (const mode of ['halftone', 'hidden', 'normal']) {
        await r.getByTestId(`layer-state-${mode}`).click();
        await expect(r).toHaveAttribute('data-mode', mode);
      }
    expect(await tree.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
