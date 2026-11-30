// Skupiny prvků v prohlížeči (pravidla-interakce: Skupiny prvků [R, 2026-11-29]).
import { expect, test } from '@playwright/test';
import { clickAt, model, moveTo, open, room, run, selection } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

/** Místnost ze 4 stěn: Ctrl+klik vybere tři, Ctrl+G a název „Plná vazba V1“. */
async function grouped(page: import('@playwright/test').Page) {
  const ids = await room(page);
  await clickAt(page, -150, 1500);
  await clickAt(page, 2000, 3150, 'Control');
  await clickAt(page, 4150, 1500, 'Control');
  await page.keyboard.press('Control+g');
  await expect(page.getByTestId('group-dialog')).toBeVisible();
  await page.getByTestId('group-dialog-name').fill('Plná vazba V1');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('group-dialog')).toBeHidden();
  return ids;
}

test.describe('pravidla-interakce / skupiny', () => {
  test('skupiny 1–3: Ctrl+klik přidá, Ctrl+G seskupí s názvem, klik vybere skupinu, Tab jeden prvek', async ({
    page,
  }) => {
    const [left, top, right] = await grouped(page);
    const m = await model(page);
    expect(Object.values(m.groupTypes).map((t) => t.name)).toEqual(['Plná vazba V1']);
    await page.keyboard.press('Escape');
    await clickAt(page, -150, 1500);
    expect((await selection(page)).walls.sort()).toEqual([left, top, right].sort());
    await expect(page.getByTestId('group-name')).toHaveValue('Plná vazba V1');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('hint')).toContainText('Stěna');
    // Tab jen zvýrazní kandidáta (Revit), vybere se klikem (pravidla-interakce: Výběr – Tab).
    await page.mouse.down();
    await page.mouse.up();
    expect((await selection(page)).walls).toEqual([left]);
    // Ctrl+Shift+G zruší skupinu, prvky zůstanou.
    await clickAt(page, 2000, 3150);
    await page.keyboard.press('Control+Shift+g');
    expect(Object.keys((await model(page)).groups)).toHaveLength(0);
    expect(Object.keys((await model(page)).elements)).toHaveLength(4);
  });

  test('skupiny 5: kopie 6× propojeně z info boxu, změna jedné se projeví ve všech', async ({ page }) => {
    const [left] = await grouped(page);
    await page.getByTestId('group-linked').click();
    await page.getByTestId('group-copy-x').fill('5000');
    await page.getByTestId('group-copy-x').press('Enter');
    await page.getByTestId('group-copy-count').fill('6');
    await page.getByTestId('group-copy-count').press('Enter');
    await page.getByTestId('group-copy-run').click();
    let m = await model(page);
    expect(Object.keys(m.groups)).toHaveLength(7);
    expect(Object.keys(m.elements)).toHaveLength(4 + 18);
    const w = m.elements[left]!;
    const end = { x: w.path.end.x, y: w.path.end.y + (w.path.end.y > w.path.start.y ? 1500 : -1500) };
    await run(page, 'wall.moveEndpoint', { wallId: left, end: 'end', point: end });
    m = await model(page);
    const len = (id: string) => {
      const p = m.elements[id]!.path;
      return Math.round(Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y));
    };
    const target = len(left);
    expect(target).not.toBe(3000);
    expect(Object.keys(m.elements).filter((id) => len(id) === target)).toHaveLength(7);
  });

  test('skupiny 6: Upravit skupinu – Hotovo je jeden krok Ctrl+Z, Zrušit vrátí', async ({ page }) => {
    const [, , , bottom] = await grouped(page);
    await page.getByTestId('group-edit').click();
    await expect(page.getByTestId('group-edit-bar')).toBeVisible();
    await clickAt(page, 2000, -150);
    expect((await selection(page)).walls).toEqual([bottom]);
    await page.getByTestId('group-edit-add').click();
    await run(page, 'wall.setProperties', { wallIds: [bottom], status: 'existing' });
    await page.getByTestId('group-edit-done').click();
    await expect(page.getByTestId('group-edit-bar')).toBeHidden();
    expect(Object.values((await model(page)).groups)[0]?.memberIds).toHaveLength(4);
    await page.keyboard.press('Control+z');
    const m = await model(page);
    expect(Object.values(m.groups)[0]?.memberIds).toHaveLength(3);
    expect(m.elements[bottom]?.status).toBe('new');
    await clickAt(page, -150, 1500);
    await page.getByTestId('group-edit').click();
    await run(page, 'wall.setProperties', { wallIds: [bottom], status: 'existing' });
    await page.getByTestId('group-edit-cancel').click();
    expect((await model(page)).elements[bottom]?.status).toBe('new');
  });

  test('skupiny 4, 5 (fáze B): Kopie K celé skupiny – Samostatná z panelu, Otočit R s kopií = otočená instance', async ({
    page,
  }) => {
    await grouped(page);
    await page.keyboard.press('k');
    await page.getByTestId('opt-group-independent').click();
    await clickAt(page, 0, 0, 'Alt');
    await moveTo(page, 800, -30);
    await page.keyboard.type('6000');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    let m = await model(page);
    expect(
      Object.values(m.groupTypes)
        .map((t) => t.name)
        .sort(),
    ).toEqual(['Plná vazba V1', 'Plná vazba V1-2']);
    // Výchozí volba zůstane poslední použitá (Samostatná); přepnout na Propojenou a otočit kopii o 90°.
    await clickAt(page, -150, 1500);
    await page.keyboard.press('r');
    await page.getByTestId('opt-group-linked').click();
    await page.getByTestId('opt-copy').check();
    // Střed otáčení klikem do výkresu (bod dřív ležel pod plátnem a test procházel jen díky zadání „0“),
    // pak úhel 90° z klávesnice.
    await clickAt(page, 0, -1500, 'Alt');
    await expect(page.getByTestId('hint')).toContainText('úhel');
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    m = await model(page);
    const rotated = Object.values(m.groups).filter((g) => g.placement.rotationDeg === 90);
    expect(rotated).toHaveLength(1);
    expect(m.groupTypes[rotated[0]!.typeId]?.name).toBe('Plná vazba V1');
  });
});
