// Prohlížečový test okna Vzhled výkazu (docs/STAV-styly-tabulek.md 2–7): tažení hrany, Zpět, styl pod myší a použitý,
// čáry, sloupec, vlastní styl a výkaz na papíře. Přepínač styly-tabulek, vymyšlená data.
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';

const T = 'STAV-styly-tabulek';
const ROOMS = 'Tabulka místností';

async function start(page: Page, name = ROOMS) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/BIM-light/?flags=styly-tabulek&ukazka=styly-tabulek');
  await page.waitForFunction(() => !!window.__bim);
  // Obsah se po otevření pohledu zavírá až za 400 ms (CLOSE_DELAY_MS).
  await page.waitForTimeout(500);
  const project = page.getByTestId('ct-project');
  if (!(await project.isVisible())) await page.getByTestId('tab-contents').click();
  await project.click();
  await page.getByTestId(`open-schedule-${name}`).click();
  await page.getByTestId('schedule-look-open').click();
  await expect(page.getByTestId('table-look')).toBeVisible();
}

const schedule = async (page: Page, name = ROOMS) =>
  Object.values((await model(page)).schedules).find((s) => s.name === name)!;

/** Kolik px má na obrazovce milimetr papíru. */
const scale = (page: Page) =>
  page
    .getByTestId('table-look-table')
    .evaluate(
      (el) => el.getBoundingClientRect().width / (el as unknown as SVGSVGElement).viewBox.baseVal.width,
    );

/** Hrana sloupce na obrazovce, kus pod trojúhelníkem; trojúhelníky se ukážou až nad tabulkou. */
async function edgeOf(page: Page, key: string) {
  await page.getByTestId('table-look-table').hover();
  const b = (await page.getByTestId(`table-look-edge-${key}`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + 50 };
}

test(`${T} 4: tažení hrany zúží sloupec jedním krokem Zpět, dvojklik ho přizpůsobí textu`, async ({
  page,
}) => {
  await start(page);
  const width = page.getByTestId('table-look-width');
  const at = await edgeOf(page, 'name');
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 15, at.y, { steps: 3 });
  await page.mouse.move(at.x - 30, at.y, { steps: 3 });
  await expect(page.getByTestId('table-look-tip')).toContainText('Sloupec Název:');
  await page.mouse.up();
  await expect(page.getByTestId('table-look-column')).toHaveText('Sloupec Název');
  expect(Number(await width.inputValue())).toBeLessThan(25);
  await page.keyboard.press('Control+z');
  await expect(width).toHaveValue('28');
  // Zpět z okna sahá jen na změny udělané v něm.
  await expect(page.getByTestId('table-look-undo')).toBeDisabled();
  await page.mouse.dblclick(at.x, at.y);
  expect(Number(await width.inputValue())).toBeGreaterThan(30);
});

test(`${T} 4: tah hrany se přichytí na nejdelší slovo, s Alt ne`, async ({ page }) => {
  await start(page);
  const at = await edgeOf(page, 'name');
  const word = await page.evaluate(() => {
    const s = Object.values(window.__bim!.model().schedules).find((x) => x.name === 'Tabulka místností')!;
    const r = window.__bim!.query('schedule.look', { scheduleId: s.id }) as {
      table: { columns: { key: string; word?: number }[] };
    };
    return r.table.columns.find((c) => c.key === 'name')!.word!;
  });
  const k = await scale(page);
  const x = at.x - (28 - word) * k;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(x + 4, at.y, { steps: 5 });
  const tip = page.getByTestId('table-look-tip');
  await expect(tip).toContainText('podle nejdelšího slova');
  await page.keyboard.down('Alt');
  await page.mouse.move(x + 5, at.y);
  await expect(tip).not.toContainText('nejdelšího');
  await page.keyboard.up('Alt');
  await page.mouse.move(x + 3, at.y);
  await page.mouse.up();
  expect((await schedule(page)).look?.over?.columns?.['rooms:name']?.width).toBe(word);
});

test(`${T} 4: tažení řádku a pole v mm mění výšku všech řádků`, async ({ page }) => {
  await start(page);
  await page.getByTestId('table-look-table').hover();
  const mark = (await page.getByTestId('table-look-edge-number').boundingBox())!;
  const k = await scale(page);
  // Spodní hrana záhlaví (8 mm) uprostřed prvního sloupce.
  const at = { x: mark.x - 8 * k, y: mark.y + (1.2 + 8) * k };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 4 * k, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('table-look-head-height')).toHaveValue(/^1[12]/);
  await page.getByTestId('table-look-row-height').fill('10');
  await page.getByTestId('table-look-row-height').press('Enter');
  expect((await schedule(page)).look?.over?.heights).toMatchObject({ row: 10 });
  await page.getByTestId('table-look-row-height').fill('1');
  await page.getByTestId('table-look-row-height').press('Enter');
  await expect(page.getByTestId('table-look-row-height')).toHaveValue('10');
});

test(`${T} 5: styl pod myší se jen ukáže, klik ho použije, vlastní styl jde přejmenovat a smazat`, async ({
  page,
}) => {
  await start(page);
  const state = page.getByTestId('table-style-state');
  const before = await schedule(page);
  await page.getByTestId('table-style-tabulka-knizni').hover();
  await expect(state).toContainText('Náhled stylu Knižní');
  expect(await schedule(page)).toEqual(before);
  await page.getByTestId('table-look-tip').hover();
  await expect(state).toContainText('Tabulka se liší od stylu Tmavé záhlaví');
  await page.getByTestId('table-style-tabulka-knizni').click();
  expect((await schedule(page)).look?.styleId).toBe('tabulka-knizni');
  await expect(page.getByTestId('table-style-save')).toBeDisabled();
  await page.getByTestId('table-style-new').click();
  await page.getByTestId('table-style-name').fill('Kancelář');
  await page.getByTestId('table-style-name').press('Enter');
  // Název už má styl ukázky: formulář zůstane otevřený.
  await expect(state).toContainText('zvol jiný');
  await page.getByTestId('table-style-name').fill('Ateliér');
  await page.getByTestId('table-style-name').press('Enter');
  await page.mouse.move(900, 650);
  await expect(state).toContainText(`Styl Ateliér mají: ${ROOMS}`);
  await page.getByTestId('table-style-rename').click();
  await page.getByTestId('table-style-name').fill('Ateliér 2');
  await page.getByTestId('table-style-name').press('Enter');
  await expect(state).toContainText('Ateliér 2');
  await page.getByTestId('table-style-delete').click();
  await expect(state).toContainText('Výchozí');
  expect((await schedule(page)).look?.over?.parts?.head).toMatchObject({ font: 'Times New Roman' });
});

test(`${T} 2, 3: písmo záhlaví, přenést vzhled a čára z obrázku`, async ({ page }) => {
  await start(page);
  await page.getByTestId('table-look-part-head').click();
  await page.getByTestId('table-look-font').click();
  await page.getByTestId('table-look-font-list').getByTitle('Arial', { exact: true }).click();
  await page.getByTestId('table-look-bigger').click();
  await page.getByTestId('table-look-copy').click();
  await expect(page.getByTestId('table-look-tip')).toContainText('vypadat jako záhlaví');
  await page.getByTestId('table-look-part-total').click();
  const over = async () => (await schedule(page)).look!.over!;
  expect((await over()).parts).toMatchObject({
    head: { font: 'Arial', size: 2.6 },
    total: { font: 'Arial', size: 2.6, color: '#ffffff' },
  });
  await page.getByTestId('table-look-line-row').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('table-look-line-name')).toHaveText('Mezi řádky');
  await page.getByTestId('table-look-pen').selectOption({ label: '0,50 mm' });
  expect((await over()).lines?.row).toMatchObject({ pen: 5 });
  await page.getByTestId('table-look-lines-none').click();
  await expect(page.getByTestId('table-look-pen')).toHaveValue('');
});

test(`${T} 4, 6, 7: sloupec – nadpis, místa, pořadí; výkaz je na papíře, bez stylu zůstává tabulkou`, async ({
  page,
}) => {
  await start(page);
  const at = await edgeOf(page, 'area');
  await page.mouse.click(at.x - 20, at.y);
  await page.getByTestId('table-look-label').fill('Výměra');
  await page.getByTestId('table-look-label').press('Enter');
  await page.getByTestId('table-look-decimals').selectOption('1');
  await page.getByTestId('table-look-left').click();
  await page.getByTestId('table-look-stamp').click();
  await expect(page.getByTestId('table-look-total')).toHaveValue('180');
  const def = await schedule(page);
  expect(def.fields).toEqual(['number', 'area', 'name', 'floorFinish']);
  expect(def.look?.over?.columns?.['rooms:area']).toMatchObject({ label: 'Výměra', decimals: 1 });
  await page.getByTestId('table-look-close').click();
  await expect(page.getByTestId('schedule-paper').locator('canvas')).toHaveCount(1);
  await expect(page.getByTestId('schedule-table')).toHaveCount(0);
  await page.getByTestId('schedule-look-open').click();
  await page.getByTestId('table-look').getByRole('button', { name: 'Stěny bez stylu' }).click();
  await expect(page.getByTestId('table-style-state')).toContainText('Styl Výchozí mají: Stěny bez stylu');
  expect((await schedule(page, 'Stěny bez stylu')).look).toBeUndefined();
});
