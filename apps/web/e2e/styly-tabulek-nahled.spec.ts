// Náhled okna Vzhled výkazu (docs/STAV-styly-tabulek.md 16 a 17, připomínka uživatele 2027-01-02): tabulka je vidět
// celá, přiblížení drží, okno se otevře bez výběru a klik vedle nebo Esc výběr zruší. Vymyšlená data.
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';

const T = 'STAV-styly-tabulek';
const ALL = ['Tabulka místností', 'Výpis dveří', 'Skladby stěn', 'Stěny bez stylu'];

async function start(page: Page, size = { width: 1366, height: 768 }) {
  await page.setViewportSize(size);
  await page.goto('/BIM-light/?flags=styly-tabulek&ukazka=styly-tabulek');
  await page.waitForFunction(() => !!window.__bim);
  // Obsah se po otevření pohledu zavírá až za 400 ms (CLOSE_DELAY_MS).
  await page.waitForTimeout(500);
  const project = page.getByTestId('ct-project');
  if (!(await project.isVisible())) await page.getByTestId('tab-contents').click();
  await project.click();
  await page.getByTestId('open-schedule-Tabulka místností').click();
  await page.getByTestId('schedule-look-open').click();
  await expect(page.getByTestId('table-look-paper')).toBeVisible();
}

/** Papír a plocha na obrazovce, přiblížení v procentech. */
async function places(page: Page) {
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  const zoom = parseInt(await page.getByTestId('table-look-zoom-real').innerText(), 10);
  return { paper: await box('table-look-paper'), work: await box('table-look-work'), zoom };
}

async function expectWhole(page: Page) {
  const { paper, work, zoom } = await places(page);
  expect(paper.x).toBeGreaterThanOrEqual(work.x);
  expect(paper.y).toBeGreaterThanOrEqual(work.y);
  expect(paper.x + paper.width).toBeLessThanOrEqual(work.x + work.width);
  expect(paper.y + paper.height).toBeLessThanOrEqual(work.y + work.height);
  expect(zoom).toBeLessThanOrEqual(100);
}

const picked = (page: Page) => page.getByTestId('table-look-picked');
const marks = (page: Page) => page.getByTestId('table-look-marks');

test(`${T} 16: každý výkaz ukázky je vidět celý, i po změně velikosti okna`, async ({ page }) => {
  await start(page);
  for (const name of ALL) {
    await page.getByTestId('table-look').getByRole('button', { name, exact: true }).click();
    await expectWhole(page);
  }
  await page.getByTestId('table-look-zoom-in').click();
  await page.setViewportSize({ width: 1100, height: 640 });
  await expect(async () => expectWhole(page)).toPass();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(async () => expectWhole(page)).toPass();
});

test(`${T} 16: dlouhý výkaz se vejde na šířku a řádky se posouvají`, async ({ page }) => {
  await start(page);
  await page.getByTestId('table-look-row-height').fill('60');
  await page.getByTestId('table-look-row-height').press('Enter');
  const { paper, work, zoom } = await places(page);
  expect(zoom).toBe(100);
  expect(paper.height).toBeGreaterThan(work.height);
  const sizes = await page
    .getByTestId('table-look-work')
    .evaluate((el) => ({ side: el.scrollWidth - el.clientWidth, down: el.scrollHeight - el.clientHeight }));
  expect(sizes.side).toBe(0);
  expect(sizes.down).toBeGreaterThan(500);
});

test(`${T} 16: kolečko přibližuje ke kurzoru a úprava přiblížení nezahodí`, async ({ page }) => {
  await start(page);
  const before = await places(page);
  const at = { x: before.paper.x + 60, y: before.paper.y + 80 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -100);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await places(page)).zoom).toBeGreaterThan(before.zoom * 1.25);
  const near = await places(page);
  const grow = near.paper.width / before.paper.width;
  expect(Math.abs(at.x - near.paper.x - 60 * grow)).toBeLessThan(3);
  expect(Math.abs(at.y - near.paper.y - 80 * grow)).toBeLessThan(3);
  await page.getByTestId('table-style-tabulka-knizni').click();
  await page.getByTestId('table-look-row-height').fill('10');
  await page.getByTestId('table-look-row-height').press('Enter');
  expect((await places(page)).zoom).toBe(near.zoom);
  await page.getByTestId('table-look-zoom-real').click();
  expect((await places(page)).zoom).toBe(100);
  await page.getByTestId('table-look-zoom-out').click();
  expect((await places(page)).zoom).toBe(80);
  await page.getByTestId('table-look-zoom-fit').click();
  await expectWhole(page);
});

test(`${T} 17: okno se otevře bez výběru, klik vybere, klik vedle a Esc výběr zruší`, async ({ page }) => {
  await start(page);
  const bar = page.getByTestId('table-look-bar');
  const clean = async () => {
    await expect(picked(page)).toHaveCount(0);
    await expect(marks(page)).toHaveCount(0);
    await expect(bar.locator('[aria-pressed=true]')).toHaveCount(0);
    await expect(page.getByTestId('table-look-size')).toBeDisabled();
    await expect(page.getByTestId('table-look-upper')).toBeDisabled();
    await expect(page.getByTestId('table-look-pick-hint')).toHaveText('Klikni na část tabulky');
  };
  await page.getByTestId('table-look-undo').hover({ force: true });
  await clean();
  const { paper, work } = await places(page);
  const cell = { x: paper.x + paper.width / 2, y: paper.y + paper.height / 2 };
  await page.mouse.move(cell.x, cell.y);
  await expect(marks(page)).toBeVisible();
  await expect(picked(page)).toHaveCount(0);
  const beside = [
    { x: work.x + 6, y: work.y + work.height / 2 },
    { x: paper.x + 6, y: paper.y + 6 },
  ];
  for (const at of beside) {
    await page.mouse.click(cell.x, cell.y);
    await expect(picked(page)).toHaveCount(1);
    await expect(page.getByTestId('table-look-size')).toBeEnabled();
    // Výběr tabulkou nepohne.
    expect((await places(page)).paper).toEqual(paper);
    await page.mouse.click(at.x, at.y);
    await clean();
  }
  // Po celé výšce tabulky klik něco vybere, i na hraně řádku.
  const top = (await page.getByTestId('table-look-table').boundingBox())!;
  for (let y = 90; y < top.height - 50; y += 4) {
    await page.mouse.click(cell.x, top.y + y);
    await expect(picked(page)).toHaveCount(1);
    await page.mouse.click(beside[0]!.x, beside[0]!.y);
    await expect(picked(page)).toHaveCount(0);
  }
  await page.mouse.click(cell.x, cell.y);
  await page.keyboard.press('Escape');
  await expect(picked(page)).toHaveCount(0);
  await expect(page.getByTestId('table-look')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('table-look')).toHaveCount(0);
});

test(`${T} 17: Esc zruší výběr a podruhé zavře okno i po práci v liště a vlevo`, async ({ page }) => {
  await start(page);
  const window = page.getByTestId('table-look');
  for (const id of ['table-look-bold', 'table-look-align-center', 'table-look-upper']) {
    await page.getByTestId('table-look-part-head').click();
    await page.getByTestId(id).click();
    await page.keyboard.press('Escape');
    await expect(picked(page)).toHaveCount(0);
    await expect(window).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(window).toHaveCount(0);
    await page.getByTestId('schedule-look-open').click();
  }
});

test(`${T} 17: tažení sloupce nepotřebuje výběr, Esc ho zruší; styl a čáry fungují dál`, async ({ page }) => {
  await start(page);
  await page.getByTestId('table-look-table').hover();
  const mark = (await page.getByTestId('table-look-edge-name').boundingBox())!;
  const at = { x: mark.x + mark.width / 2, y: mark.y + 40 };
  const width = async () =>
    Object.values((await model(page)).schedules).find((s) => s.name === ALL[0])!.look?.over?.columns?.[
      'rooms:name'
    ]?.width;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await width()).toBe(28);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y, { steps: 4 });
  await page.mouse.up();
  expect(await width()).toBeGreaterThan(35);
  await expect(picked(page)).toHaveCount(0);
  await page.getByTestId('table-look-part-head').click();
  await expect(picked(page)).toHaveCount(1);
  await page.getByTestId('table-style-tabulka-knizni').hover();
  await expect(picked(page)).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
  await page.getByTestId('table-look-tip').hover();
  await expect(picked(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('table-look-lines-none').click();
  await expect(page.getByTestId('table-look-pen')).toHaveValue('');
});

/** Skutečná šířka tučného záhlaví 2,5 mm v mm, změřená stejně, jak text kreslí program. */
const headWidth = (page: Page, font: string) =>
  page.evaluate(async (f) => {
    await document.fonts.load(`bold 40px ${f}`);
    const c = document.createElement('canvas').getContext('2d')!;
    c.font = `bold 100px ${f}`;
    const cap = c.measureText('0').actualBoundingBoxAscent;
    return (c.measureText('Plocha [m²]').width / cap) * 2.5;
  }, font);

test(`${T} 18: „Plocha [m²]“ se zalomí, až když se nevejde, v Arialu i v písmu výkresu`, async ({ page }) => {
  await start(page);
  await page.getByTestId('table-style-tabulka-technicky').click();
  const headHeight = () =>
    page.evaluate((name) => {
      const s = Object.values(window.__bim!.model().schedules).find((x) => x.name === name)!;
      const r = window.__bim!.query('schedule.look', { scheduleId: s.id }) as {
        table: { rows: { top: number; bottom: number }[] };
      };
      return r.table.rows[0]!.top - r.table.rows[0]!.bottom;
    }, ALL[0]!);
  await page.getByTestId('table-look-table').hover();
  const edge = (await page.getByTestId('table-look-edge-area').boundingBox())!;
  await page.mouse.click(edge.x - 8, edge.y + 12);
  await expect(page.getByTestId('table-look-column')).toHaveText('Sloupec Plocha');
  const width = page.getByTestId('table-look-width');
  const set = async (mm: number) => {
    await width.fill(mm.toFixed(1));
    await width.press('Enter');
    return headHeight();
  };
  // Okraj buňky je ve stylu Technický 1,5 mm z obou stran.
  for (const font of ['Arial', 'osifont']) {
    if (font === 'osifont') {
      await page.getByTestId('table-look-font').click();
      await page.getByTestId('table-look-font-default').click();
    }
    const text = await headWidth(page, font);
    const low = await set(text + 3 + 0.7);
    expect(await set(text + 3 - 0.2), font).toBeGreaterThan(low);
  }
});
