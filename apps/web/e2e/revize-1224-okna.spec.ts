// Revize 2026-12-24, druhá část: pole a tlačítka v editorech, knihovnách a oknech – zápis odchodem z pole, Esc,
// jeden krok Zpět na jednu akci uživatele (docs/revize/2026-12-24-rozhrani.md).
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, run } from './helpers.ts';
import { openGroup, openSnapMenu, settingsPick } from './rozhrani-helpers.ts';
import { viewGroup } from './contents-helpers.ts';
import { newSymbol2D, openLibraryWindow, openSection, openTypeEditor } from './panel-helpers.ts';

const P = 'prirucka-vzhledu 6';
const Z = 'základ 6';

/** Zpět z lišty: fokus pole ho neovlivní. */
const undo = (page: Page) => page.getByTestId('undo').click();
const whole = (page: Page) => page.evaluate(() => JSON.stringify(window.__bim!.model()));
const look = async (page: Page) => (await model(page)).display;

test(`${P}: Esc v názvu hladiny Editoru 2D název nechá, Enter je jeden krok Zpět (RR-45)`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await newSymbol2D(page);
  await page.getByTestId('editor2d-layer-new').click();
  const layer = Object.values((await look(page)).layers).find((l) => l.name === 'Hladina 1')!;
  const name = async () => (await look(page)).layers[layer.id]?.name;
  const row = page.getByTestId(`editor2d-layer-${layer.id}`);
  const field = page.getByTestId('editor2d-layer-rename');
  await row.dblclick();
  await field.fill('Osy');
  await field.press('Escape');
  await expect(field).toHaveCount(0);
  expect(await name()).toBe('Hladina 1');
  await row.dblclick();
  await field.fill('Osy');
  await field.press('Enter');
  await expect.poll(name).toBe('Osy');
  await page.keyboard.press('Control+z');
  await expect.poll(name).toBe('Hladina 1');
});

test(`${Z}: Uložit kóty jako styl je jeden krok Zpět (RR-42)`, async ({ page }) => {
  await open(page);
  const styles = async () => Object.keys((await look(page)).styles).length;
  const before = await styles();
  await settingsPick(page, 'settings-dimensions');
  page.on('dialog', (d) => void d.accept('Kóty 2'));
  await page.getByTestId('dim-settings-save').click();
  await expect.poll(styles).toBe(before + 1);
  await page.getByTestId('dim-settings-done').click();
  await page.keyboard.press('Control+z');
  await expect.poll(styles).toBe(before);
});

test('standard-rucni-kresleni: Ctrl+Z v hledání Editoru typů vrací psaný text, ne model (RR-53)', async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const before = await whole(page);
  await openTypeEditor(page);
  await page.getByTestId('type-search').click();
  await page.keyboard.type('zdivo');
  await page.keyboard.press('Control+z');
  expect(await whole(page)).toBe(before);
  await expect(page.getByTestId('type-search')).not.toHaveValue('zdivo');
});

test('STAV-materialy: zaškrtnutý materiál knihovny přežije další hledání (RR-66)', async ({ page }) => {
  await open(page);
  await openTypeEditor(page);
  await page.getByTestId('type-kind-materials').click();
  await page.getByTestId('window-type-new').click();
  const rows = page.getByTestId('mat-lib-row');
  await page.getByTestId('mat-lib-insulation-xps').check();
  // Druhý materiál přes hledání, které první zaškrtnutý schová.
  const other = rows.filter({ hasNotText: 'XPS' }).first();
  const name = (await other.locator('strong, span, label').first().innerText()).split('\n')[0]!.trim();
  await page.getByTestId('mat-lib-search').fill(name);
  await expect(page.getByTestId('mat-lib-insulation-xps')).toHaveCount(0);
  await rows.first().locator('input').check();
  await expect(page.getByTestId('mat-lib-load')).toContainText('(2)');
});

test(`${P}: Enter v názvu nového stylu ho založí (RR-75)`, async ({ page }) => {
  await open(page);
  await settingsPick(page, 'settings-display');
  await page.getByTestId('ds-style-open-Projekt').click();
  await page.getByTestId('ds-style-new').click();
  await page.getByTestId('ds-style-new-name').fill('Pro statika');
  await page.getByTestId('ds-style-new-name').press('Enter');
  await expect
    .poll(async () => Object.values((await look(page)).styles).map((s) => s.name))
    .toContain('Pro statika');
});

test('prirucka-vzhledu: záporná rozteč mřížky se odmítne a mřížka jde dál zapnout (RR-76)', async ({
  page,
}) => {
  await open(page);
  await openSnapMenu(page);
  const grid = page.getByTestId('opt-grid');
  await grid.click();
  await page.getByTestId('opt-grid-step').fill('-100');
  await page.getByTestId('opt-grid-step').press('Tab');
  await expect(grid).toHaveAttribute('aria-checked', 'true');
  expect(Number(await page.getByTestId('opt-grid-step').inputValue())).toBeGreaterThan(0);
});

test(`${Z}: stupeň dokumentace ukáže po Zpět volbu z modelu (RR-77)`, async ({ page }) => {
  await open(page);
  await openSection(page, 'info');
  const stage = page.getByTestId('pi-stage');
  await stage.selectOption('DPS');
  await stage.selectOption('__vlastni');
  await page.getByTestId('pi-stage-own').fill('Pasport');
  await page.getByTestId('pi-stage-own').press('Tab');
  await undo(page);
  await expect(stage).toHaveValue('DPS');
});

test(`${Z}: atypický stupeň po Zpět nezapíše s novou hodnotou i staré (RR-85, RR-83)`, async ({ page }) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id = ''] = await run(page, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: { x: 0, y: 0 },
    width: 1000,
  });
  await clickAt(page, 1500, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  const box = page.getByTestId('stair-step');
  if (!(await box.getByTestId('field-left').isVisible()))
    await box.locator('summary, button').first().click();
  const width = () =>
    page.evaluate((x) => {
      const o = window.__bim!.model().stairs[x]!.steps['1'] as
        { outline?: { x: number; y: number }[] } | undefined;
      const all = JSON.stringify(o?.outline ?? null).match(/"y":(-?[\d.]+)/g) ?? [];
      const ys = all.map((t) => Number(t.slice(4)));
      return ys.length ? Math.round(Math.max(...ys) - Math.min(...ys)) : 0;
    }, id);
  await box.getByTestId('field-left').fill('300');
  await box.getByTestId('field-left').press('Tab');
  await expect.poll(width).toBe(1300);
  await undo(page);
  await expect.poll(width).toBe(0);
  await box.getByTestId('field-right').fill('100');
  await box.getByTestId('field-right').press('Tab');
  await expect.poll(width).toBe(1100);
});

test(`${P}: počet kopií jde vymazat a napsat znovu (RR-20)`, async ({ page }) => {
  await open(page);
  await page.keyboard.press('Escape');
  await run(page, 'wall.create', {
    storeyId: await page.evaluate(() => window.__bim!.storeyId()),
    typeId: await page.evaluate(() => window.__bim!.typeId('Zdivo 300')),
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
  });
  await clickAt(page, 1000, 0);
  await page.keyboard.press('p');
  const count = page.getByTestId('opt-array-count');
  await count.click();
  await count.press('End');
  await count.press('Backspace');
  await page.keyboard.type('25');
  await expect(count).toHaveValue('25');
});

test(`${Z}: Enter na tlačítku Zrušit okno Změnit velikost zruší, ne potvrdí (RR-22)`, async ({ page }) => {
  await open(page);
  await run(page, 'wall.create', {
    storeyId: await page.evaluate(() => window.__bim!.storeyId()),
    typeId: await page.evaluate(() => window.__bim!.typeId('Zdivo 300')),
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
  });
  await clickAt(page, 1000, 0);
  await page.keyboard.press('Control+k');
  const dialog = page.getByTestId('scale-dialog');
  await dialog.getByRole('button', { name: 'Zrušit' }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('select');
});

test(`${Z}: okno krovu bere klávesy hned po otevření, Delete střechu nesmaže (RR-87)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strechy&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const roofs = () =>
    page.evaluate(() => window.__bim!.query('roof.list', {}) as { id: string; edges: { kind: string }[] }[]);
  const all = await roofs();
  const id = all.find((r) => r.edges.some((e) => e.kind === 'gable'))!.id;
  const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), id);
  await page.mouse.click(at!.x, at!.y);
  await page.getByTestId('roof-frame-create').click();
  await expect(page.getByTestId('frame-dialog')).toBeVisible();
  await page.keyboard.press('Delete');
  expect(await roofs()).toHaveLength(all.length);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('frame-dialog')).toHaveCount(0);
});

test(`${P}: datum výkresu se zapíše až s celým rokem, jedním krokem Zpět (RR-46)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-D.1.1.01').dblclick();
  await openGroup(page, 'raz');
  const date = () =>
    page.evaluate(() => {
      const all = Object.values(window.__bim!.model().sheets);
      return all.map((x) => x.data?.issueDate).find(Boolean) ?? null;
    });
  const before = await date();
  await page.getByTestId('sheet-data-issueDate').click({ position: { x: 12, y: 8 } });
  await page.keyboard.type('10092027');
  await page.getByTestId('sheet-data-issueDate').blur();
  await expect.poll(date).toMatch(/^2027-/);
  await undo(page);
  expect(await date()).toBe(before);
});

test(`${P}: výšku elektro prvku zapíše odchod z pole i s mezerou po tisících (RR-64)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=elektro');
  const socket = async () =>
    (
      (await page.evaluate(() => window.__bim!.query('electro.list', {}))) as {
        id: string;
        mark?: string;
        position?: { x: number; y: number };
      }[]
    ).find((r) => r.mark === 'Z2, D1, T1')!;
  await expect.poll(async () => !!(await socket())).toBe(true);
  const { id, position } = await socket();
  await clickAt(page, position!.x, position!.y);
  const field = page.getByTestId('electro-height');
  await field.fill('1 200');
  await field.press('Tab');
  await expect
    .poll(() => page.evaluate((x) => window.__bim!.model().electroElements[x]?.height, id))
    .toBe(1200);
});

test(`${P}: Esc ve výšce základu hodnotu vrátí a nezapíše (RR-68)`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=zaklady');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().footings ?? {}).length > 0);
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await clickAt(page, -165, 2500);
  const field = page.getByTestId('footing-bottom');
  const before = await field.inputValue();
  await field.fill('−1550');
  await field.press('Escape');
  await expect(field).toHaveValue(before);
  await expect(page.getByTestId('footing-info')).toBeVisible();
});

test(`${P}: Esc v nové kategorii značek ji nezaloží (RR-72)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=znacky&flags=znacky-menu');
  await page.waitForFunction(() => !!window.__bim);
  const names = () =>
    page.evaluate(() => Object.values(window.__bim!.model().symbolCategories).map((c) => c.name));
  await openLibraryWindow(page, 'symbols');
  await page.getByTestId('lib-new-cat').first().click();
  await page.getByTestId('lib-new-cat-input').fill('Omylem');
  await page.getByTestId('lib-new-cat-input').press('Escape');
  await expect(page.getByTestId('lib-new-cat-input')).toHaveCount(0);
  expect(await names()).not.toContain('Omylem');
  await page.getByTestId('lib-new-cat').first().click();
  await page.getByTestId('lib-new-cat-input').fill('Zahrada');
  await page.getByTestId('lib-new-cat-input').press('Enter');
  await expect.poll(names).toContain('Zahrada');
  expect((await names()).filter((n) => n === 'Zahrada')).toHaveLength(1);
});

test(`${P}: přejmenování šablony zapíše i odchod z pole (RR-74)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=sablona');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('template-save-as').click();
  const save = page.getByTestId('save-template-dialog');
  await save.getByTestId('template-name').fill('Kancelář 2027');
  await save.getByTestId('template-save').click();
  await expect(save).toHaveCount(0);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('templates').click();
  const dialog = page.getByTestId('templates-dialog');
  await dialog
    .getByTestId('template-item')
    .filter({ hasText: 'Kancelář 2027' })
    .getByTestId('template-rename')
    .click();
  await dialog.getByTestId('template-rename-input').fill('Kancelář 2028');
  await dialog.getByTestId('template-rename-input').press('Tab');
  await expect(dialog.getByTestId('template-item').filter({ hasText: 'Kancelář 2028' })).toBeVisible();
});

test(`${Z}: nové pravidlo pohledu je jeden krok Zpět (RR-70)`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pohledy-upravy');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('ct-views').click();
  const rules = async () => Object.keys((await look(page)).rules).length;
  const before = await rules();
  await page.locator('[data-testid="saved-view"][data-name="Půdorys 1.NP – s úpravami"]').click();
  await viewGroup(page, 'Úpravy pohledu');
  await page.getByTestId('view-rule-add').click();
  await expect.poll(rules).toBe(before + 1);
  await undo(page);
  expect(await rules()).toBe(before);
});
