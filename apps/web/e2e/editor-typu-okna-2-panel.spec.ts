// Info panel okna, dveří a střešního okna (docs/maketa-editor-typu.md, pravidlo 7; scéna editor-typu-okna-2): náhled s mírou, jen hodnoty kusu, více kusů, vkládání a střešní okno.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';

const M = 'maketa-editor-typu';

interface Placed {
  id: string;
  sill: number;
  status: string;
  tag?: string;
  fill?: { typeId: string; mirror: boolean; insulationOverlap?: number };
}
async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=editor-typu-okna-2');
  await page.waitForFunction(() => !!window.__bim);
}
const placed = (page: Page, mark: string) =>
  page.evaluate((k) => {
    const m = window.__bim!.model();
    const id = Object.values(m.windowTypes).find((t) => t.mark === k)?.id;
    return Object.values(m.openings).filter((o) => o.fill?.typeId === id);
  }, mark) as unknown as Promise<Placed[]>;
async function pick(page: Page, mark: string, count = 99) {
  const ids = (await placed(page, mark)).slice(0, count).map((o) => o.id);
  await page.evaluate((x) => window.__bim!.pickOpenings(x), ids);
  return ids;
}
async function section(page: Page, id: string) {
  const head = page.getByTestId(`fp-sec-${id}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}
async function fill(page: Page, id: string, v: string) {
  await page.getByTestId(id).fill(v);
  await page.getByTestId(id).press('Enter');
}
const title = (page: Page) => page.getByTestId('infobox-title');

test(`${M} / 7: najetí na Parapet přepne na řez s mírou; změna platí jen pro tento kus, Zpět po kroku`, async ({
  page,
}) => {
  await open(page);
  await pick(page, 'O2', 1);
  await expect(title(page)).toHaveText('Okno O2');
  await expect(page.getByTestId('fp-preview')).toHaveAttribute('data-view', 'el');
  await page.getByTestId('window-sill').hover();
  await expect(page.getByTestId('fp-preview')).toHaveAttribute('data-view', 'sc');
  await expect(page.getByTestId('fp-preview')).toHaveAttribute('data-by', 'field');
  await fill(page, 'window-sill', '700');
  expect((await placed(page, 'O2')).map((o) => o.sill)).toEqual([700, 900, 900, 900, 900, 900]);
  await page.getByTestId('fp-sec-reveal-head').click();
  await fill(page, 'window-insulation-overlap', '10');
  await fill(page, 'window-insulation-overlap', '');
  expect((await placed(page, 'O2'))[0]!.fill!.insulationOverlap).toBeUndefined();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
  expect((await placed(page, 'O2'))[0]!.sill).toBe(900);
});

test(`${M} / 7: sekce Typ je jen ke čtení – Upravit typ… otevře editor, kopie platí jen pro tento kus`, async ({
  page,
}) => {
  await open(page);
  await pick(page, 'D2', 1);
  await section(page, 'type');
  await expect(page.getByTestId('fp-sec-type')).toContainText('dveřní otvíravé L');
  await expect(page.getByTestId('fp-sec-type').locator('input, select')).toHaveCount(0);
  await page.getByTestId('window-type-copy').click();
  expect(await placed(page, 'D2')).toHaveLength(6);
  await expect(title(page)).toHaveText('Dveře D8');
  await section(page, 'type');
  await page.getByTestId('window-open-types').click();
  await expect(page.getByTestId('window-type-D8')).toHaveAttribute('aria-current', 'true');
});

test(`${M} / 7: více kusů – různé hodnoty se nezapíšou, levé obrátí jen kus, který levý není`, async ({
  page,
}) => {
  await open(page);
  await pick(page, 'O1');
  const before = await placed(page, 'O1');
  await expect(title(page)).toHaveText('4 okna');
  await expect(page.getByTestId('window-sill')).toHaveAttribute('placeholder', '— různé —');
  await page.getByTestId('window-sill').click();
  await page.getByTestId('window-status').focus();
  expect(await placed(page, 'O1')).toEqual(before);
  await page.getByTestId('window-hand-left').click();
  expect((await placed(page, 'O1')).map((o) => o.fill!.mirror)).toEqual([false, false, false, false]);
  await expect(page.getByTestId('window-hand-left')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+z');
  expect(await placed(page, 'O1')).toEqual(before);
  await page.getByTestId('window-status').selectOption('demolished');
  expect((await placed(page, 'O1')).every((o) => o.status === 'demolished')).toBe(true);
});

test(`${M} / 7: různé typy – obrázky s počty, klik nechá vybrané jen jeden typ`, async ({ page }) => {
  await open(page);
  const ids = [...(await placed(page, 'O1')), ...(await placed(page, 'O3'))].map((o) => o.id);
  await page.evaluate((x) => window.__bim!.pickOpenings(x), ids);
  await expect(page.getByTestId('window-count-O1')).toContainText('4× O1');
  await page.getByTestId('window-count-O3').click();
  await expect(title(page)).toHaveText('2 okna');
  await page.getByTestId('window-type-select').click();
  await page.getByTestId('window-type-select-O2').click();
  expect(await placed(page, 'O2')).toHaveLength(8);
  expect(await placed(page, 'O3')).toHaveLength(0);
});

test(`${M} / 7: vkládání – typ z nabídky s obrázky, parapet a stav nových kusů, mezerník zrcadlí`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-window').click();
  await expect(title(page)).toHaveText('Nové okno');
  await page.getByTestId('new-window-type').click();
  await page.getByTestId('new-window-type-O6').click();
  await expect(page.getByTestId('fp-sec-new')).toContainText(/O6 · 1\s000 × 2\s250/);
  await fill(page, 'window-sill', '300');
  await page.getByTestId('new-status').selectOption('existing');
  const known = new Set((await placed(page, 'O6')).map((o) => o.id));
  await page.evaluate(() => window.__bim!.setView(0.05, -900, 700));
  await moveTo(page, 14000 + 13525, 9000);
  await page.keyboard.press('Space');
  await clickAt(page, 14000 + 13525, 9000);
  await expect.poll(async () => (await placed(page, 'O6')).length).toBe(3);
  const o = (await placed(page, 'O6')).find((x) => !known.has(x.id))!;
  expect([o.sill, o.status, o.fill!.mirror]).toEqual([300, 'existing', true]);
});

test(`${M} / 7: mezerník ve Výběru přehodí levé a pravé, popiska a označení zůstaly v panelu`, async ({
  page,
}) => {
  await open(page);
  await pick(page, 'O6', 1);
  await page.keyboard.press('Space');
  expect((await placed(page, 'O6')).map((o) => o.fill!.mirror)).toEqual([true, false]);
  await section(page, 'tag');
  await fill(page, 'window-tag', 'O99');
  await expect(page.getByTestId('fp-sec-tag-head')).toContainText('O99');
  await expect(page.getByTestId('window-renumber')).toBeVisible();
  await section(page, 'view');
  await page.getByTestId('opening-plan-display').selectOption('overhead');
  await page.getByTestId('window-delete').click();
  expect(await placed(page, 'O6')).toHaveLength(1);
});

test(`${M} / 7: střešní okno – spodní hrana, ukotvení a stav; pohled bez půdorysu ve stěně`, async ({
  page,
}) => {
  await open(page);
  const roof = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      return Object.values(m.slabOpenings).flatMap((o) => (o.fill ? [{ id: o.id, status: o.status }] : []));
    });
  await page.evaluate(() => window.__bim!.setView(0.09, 200, 700));
  await clickAt(page, 1500, 600);
  await expect(title(page)).toHaveText('Střešní okno O9');
  await expect(page.getByTestId('fp-tab-pl')).toHaveCount(0);
  await expect(page.getByTestId('window-sill')).toHaveValue(/^1\s000$/);
  await fill(page, 'window-sill', '1200');
  await expect(page.getByTestId('fp-sec-piece-head')).toContainText(/spodní hrana 1\s200/);
  await clickAt(page, 3500, 600, 'Shift');
  await expect(title(page)).toHaveText('2 střešní okna');
  await expect(page.getByTestId('window-sill')).toHaveAttribute('placeholder', '— různé —');
  await page.getByTestId('window-status').selectOption('existing');
  expect((await roof()).filter((o) => o.status === 'existing')).toHaveLength(2);
  await page.keyboard.press('Control+z');
  expect((await roof()).filter((o) => o.status === 'existing')).toHaveLength(0);
});

test(`${M} / 7: popis střešního okna posunutý z místa vrátí panel zpátky (DP-14)`, async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__bim!.setView(0.09, 200, 700));
  await clickAt(page, 1500, 600);
  await section(page, 'tag');
  await expect(page.getByTestId('window-tag-reset')).toHaveCount(0);
  const offsets = () =>
    page.evaluate(() =>
      Object.values(window.__bim!.model().slabOpenings).flatMap((o) => (o.fill?.tagOffset ? [o.id] : [])),
    );
  await page.evaluate(() => {
    const id = window.__bim!.selection().slabOpenings[0]!;
    window.__bim!.run('opening.setTagOffset', { openingIds: [id], offset: { x: 300, y: 0 } });
  });
  expect(await offsets()).toHaveLength(1);
  await page.getByTestId('window-tag-reset').click();
  expect(await offsets()).toHaveLength(0);
});
