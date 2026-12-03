// Zpět / Znovu jednou metodou sezení (kolo 4 oprav z revize; seznam chybějících testů v revizi 69-e2e-3):
// řetěz stěn, hranice dialogů a úprav skupiny, úprava více stěn jedním krokem.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, model, open, room, run, wall, walls } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

const wallConnections = async (page: Page) =>
  Object.values((await model(page)).relations).filter((r) => r.kind === 'wall-connection');

test.describe('revize kódu: Zpět / Znovu', () => {
  test('revize 50-2, 50-3: Ctrl+Z uprostřed řetězu stěn vrátí jeho poslední stěnu, řetěz pokračuje a Ctrl+Y ji nevrátí', async ({
    page,
  }) => {
    await page.keyboard.press('w');
    await clickAt(page, 0, 0);
    await clickAt(page, 3000, 0);
    await clickAt(page, 3000, 2000);
    expect((await walls(page)).length).toBe(2);
    await page.keyboard.press('Control+z');
    expect((await walls(page)).length).toBe(1);
    await page.keyboard.press('Control+y');
    expect((await walls(page)).length).toBe(1);
    // Řetěz pokračuje z konce první stěny a nový úsek se na ni napojí (dřív: příkaz odmítnut, řetěz visel).
    await clickAt(page, 3000, -2000);
    expect((await walls(page)).length).toBe(2);
    expect(await wallConnections(page)).toHaveLength(1);
    await expect(page.getByTestId('toast')).toHaveCount(0);
  });

  test('revize 62-1: Ctrl+Z v editoru okna hned po otevření nevrátí nic z výkresu', async ({ page }) => {
    await room(page);
    await page.keyboard.press('Shift+O');
    await clickAt(page, 2000, 0);
    await page.keyboard.press('Escape');
    await clickAt(page, 2000, 0);
    await page.getByTestId('window-tab-type').click();
    await page.getByTestId('window-edit').click();
    await expect(page.getByTestId('window-editor')).toBeVisible();
    await expect(page.getByTestId('undo')).toBeDisabled();
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    expect(Object.keys((await model(page)).openings)).toHaveLength(1);
    await expect(page.getByTestId('window-editor')).toBeVisible();
    // Změna typu v editoru se vrátit dá; dál už nic.
    const handle = async () => Object.values((await model(page)).windowTypes)[0]!.hardware.handle;
    const before = await handle();
    await page.getByTestId('we-handle').selectOption('none');
    await expect.poll(handle).toBe('none');
    await page.keyboard.press('Control+z');
    await expect.poll(handle).toBe(before);
    await page.keyboard.press('Control+z');
    expect(Object.keys((await model(page)).openings)).toHaveLength(1);
    await page.getByTestId('window-editor-done').click();
    await expect(page.getByTestId('undo')).toBeEnabled();
  });

  test('revize 62-1: Ctrl+Z v okně Priority spojování hned po otevření nevrátí nic z výkresu', async ({
    page,
  }) => {
    await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-priorities').click();
    await expect(page.getByTestId('priorities-dialog')).toBeVisible();
    await page.getByTestId('priorities-dialog').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    expect((await walls(page)).length).toBe(1);
    await page.getByTestId('priorities-close').click();
    await page.keyboard.press('Control+z');
    expect((await walls(page)).length).toBe(0);
  });

  test('revize 60-1: změna tloušťky více stěn je jeden krok – jedno Ctrl+Z vrátí všechny', async ({
    page,
  }) => {
    await room(page);
    const types = async () => (await walls(page)).map((w) => w.typeId);
    const before = await types();
    await page.keyboard.press('Control+a');
    await page.getByTestId('sel-thickness').fill('450');
    await page.getByTestId('sel-thickness').press('Enter');
    await page.getByTestId('sel-thickness').blur();
    const changed = await types();
    expect(new Set(changed).size).toBe(1);
    expect(changed[0]).not.toBe(before[0]);
    await page.keyboard.press('Control+z');
    expect(await types()).toEqual(before);
  });

  test('revize 04-1: Zpět během úprav skupiny se zastaví na vstupu do úprav', async ({ page }) => {
    const [left, , , bottom] = await room(page);
    await clickAt(page, -150, 1500);
    await clickAt(page, 2000, 3150, 'Control');
    await clickAt(page, 4150, 1500, 'Control');
    await page.keyboard.press('Control+g');
    await page.getByTestId('group-dialog-name').fill('Vazba');
    await page.keyboard.press('Enter');
    // Krok těsně před vstupem do úprav: Zpět v režimu úprav na něj nesmí dosáhnout.
    await run(page, 'wall.setProperties', { wallIds: [bottom], status: 'existing' });
    await page.getByTestId('group-edit').click();
    await expect(page.getByTestId('group-edit-bar')).toBeVisible();
    await expect(page.getByTestId('undo')).toBeDisabled();
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    let m = await model(page);
    expect(m.elements[bottom]?.status).toBe('existing');
    expect(Object.keys(m.groups)).toHaveLength(1);
    // Kroky uvnitř režimu se vracejí, víc ne.
    await run(page, 'wall.setProperties', { wallIds: [left], status: 'existing' });
    await expect(page.getByTestId('undo')).toBeEnabled();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
    m = await model(page);
    expect(m.elements[left]?.status).toBe('new');
    expect(m.elements[bottom]?.status).toBe('existing');
    // Zpět uvnitř úprav a pak Zrušit: stav při vstupu, Znovu nic nevrátí.
    await run(page, 'wall.setProperties', { wallIds: [left], status: 'existing' });
    await page.keyboard.press('Control+z');
    await page.getByTestId('group-edit-cancel').click();
    await expect(page.getByTestId('redo')).toBeDisabled();
    m = await model(page);
    expect(m.elements[left]?.status).toBe('new');
    expect(m.elements[bottom]?.status).toBe('existing');
    expect(Object.keys(m.groups)).toHaveLength(1);
  });
});
