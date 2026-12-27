// Prohlížečový test návratu zkratek editoru skříně (pokyn uživatele 2026-12-27: „staré by neměly mizet“). Skutečná myš.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup, frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'pokyn uživatele 2026-12-27 / návrat skříně';

/** Skříň 2 000 × 2 200 se třemi sloupci v editoru; 120 mm vpravo stojí další skříň. */
async function openEditor(page: Page) {
  await openFlag(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 2000, height: 2200, depth: 600, shelves: 0, doors: 0 };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 3 });
  await run(page, 'cabinet.create', { storeyId, point: { x: 2120, y: 0 }, ...size });
  await clickAt(page, 1000, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const cab = () => page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]!, id);
  type Sp = { spaces: { front: string }[] };
  const fronts = async () =>
    (
      (await page.evaluate((cid) => window.__bim!.query('cabinet.spaces', { cabinetId: cid }), id)) as Sp
    ).spaces.map((s) => s.front);
  return { cab, fronts };
}

async function click(page: Page, testid: string, key?: 'Control') {
  const el = page.getByTestId(testid).first();
  await el.scrollIntoViewIfNeeded();
  const box = (await el.boundingBox())!;
  if (key) await page.keyboard.down(key);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}
const inFront = async (page: Page, x: number, z: number) => {
  const p = await frontPoint(page, x, z);
  await page.mouse.click(p.x, p.y);
};
const undo = (page: Page) => page.keyboard.press('Control+z');

test(`${T} 1, 9: čelo bez výběru dostane celá skříň, vybraná přihrádka jen sama a druhy čel nabídne hned`, async ({
  page,
}) => {
  const { fronts } = await openEditor(page);
  await addGroup(page, 'cela');
  await click(page, 'cm-fn-dvPar');
  await expect.poll(fronts).toEqual(['doors', 'doors', 'doors']);
  await undo(page);
  await expect.poll(fronts).toEqual(['none', 'none', 'none']);
  await click(page, 'cm-back');
  await inFront(page, 1000, 1200);
  await click(page, 'cm-fn-dvL');
  await expect.poll(fronts).toEqual(['none', 'door', 'none']);
});

test(`${T} 4: lišta vpravo dosáhne k sousední skříni a hláška řekne šířku; vlevo bez souseda 50 mm`, async ({
  page,
}) => {
  const { cab } = await openEditor(page);
  await addGroup(page, 'listy');
  await click(page, 'cm-fn-listaP');
  await expect(page.getByTestId('toast').last()).toContainText('120 mm');
  await click(page, 'cm-fn-listaL');
  await expect.poll(async () => (await cab()).corpus?.fillers).toEqual({ right: 120, left: 50 });
});

test(`${T} 5, 6, 8: vybraný bok dostane dekor, zámek a háčky vždy jedním klikem`, async ({ page }) => {
  const { cab } = await openEditor(page);
  const side = async () => (await cab()).boards.find((b) => b.name === 'bok levý')!;
  await inFront(page, 9, 1300);
  await expect(page.getByTestId('cm-title')).toHaveText('Bok levý');
  const before = (await side()).materialId;
  await click(page, 'tb-paint-ltd-walnut');
  await expect.poll(async () => (await side()).materialId).not.toBe(before);
  await click(page, 'cm-fn-hacky');
  await expect
    .poll(async () => (await cab()).fittings?.map((f) => [f.kind, f.host]))
    .toEqual([['hook', (await side()).id]]);
  await expect(page.getByTestId('cm-title')).toHaveText('Háček');
  await click(page, 'cm-unpick');
  await inFront(page, 9, 1000);
  const was = !!(await side()).locked;
  await click(page, 'cm-quick-lock');
  await expect.poll(async () => !!(await side()).locked).toBe(!was);
});

test(`${T} 8: další klik na Madlo v rychlé liště vezme další rozteč, Ctrl úchytku ubere`, async ({
  page,
}) => {
  await openEditor(page);
  await addGroup(page, 'cela');
  await click(page, 'cm-fn-dvPar');
  const bar = page.getByTestId('cm-quick-bar');
  await click(page, 'cm-quick-bar');
  await expect(bar).toHaveText(/Madlo \d+/);
  const first = await bar.textContent();
  await click(page, 'cm-quick-bar');
  await expect(bar).not.toHaveText(first!);
  await click(page, 'cm-quick-bar', 'Control');
  await expect(bar).toHaveText('Madlo');
});

test('nález koordinátora 2026-12-27: dlaždice pod kurzorem se při klikání nehne, ať je vybráno cokoli', async ({
  page,
}) => {
  await openEditor(page);
  const top = async () => Math.round((await page.getByTestId('cm-page').boundingBox())!.y);
  await inFront(page, 1000, 1200);
  await expect(page.getByTestId('cm-unpick')).toBeVisible();
  const start = await top();
  for (const id of ['cm-fn-pricka', 'cm-fn-pricka', 'cm-fn-dvPar']) {
    await click(page, id);
    expect(await top()).toBe(start);
  }
  const madlo = page.getByTestId('cm-quick-bar');
  await madlo.click();
  await expect(madlo).toHaveText(/Madlo \d+/);
  expect(await top()).toBe(start);
  await inFront(page, 760, 1200);
  await inFront(page, 760, 1200);
  await expect(page.getByTestId('cm-quick-palette')).toBeVisible();
  expect(await top()).toBe(start);
});

test('připomínka uživatele 2026-12-27 / typ pantu: v Čelech pod dvířky i v Nastavit přihrádky, názvy celé na jednom řádku', async ({
  page,
}) => {
  const { cab, fronts } = await openEditor(page);
  const whole = async () => {
    for (const id of ['pantN', 'pantP', 'pantV']) {
      const name = page.getByTestId(`cm-fn-${id}`).locator('span:not(.cm-pic)');
      const fit = await name.evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const tile = e.closest('button')!.getBoundingClientRect();
        const text = r.getBoundingClientRect();
        return text.left >= tile.left && text.right <= tile.right && r.getClientRects().length === 1;
      });
      expect(fit, id).toBe(true);
    }
  };
  // Verdana = šířka písma na Linuxu.
  await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
  await inFront(page, 1000, 1200);
  await click(page, 'cm-fn-dvPar');
  await expect.poll(fronts).toEqual(['none', 'doors', 'none']);
  await inFront(page, 300, 1200);
  await inFront(page, 1000, 2100);
  await click(page, 'cm-tab-nastavit');
  await whole();
  await click(page, 'cm-fn-pantV');
  const overlays = async () => JSON.stringify((await cab()).spaces).match(/"overlay":"\w+"/g);
  await expect.poll(overlays).toEqual(['"overlay":"inset"']);
  await click(page, 'cm-unpick');
  await addGroup(page, 'cela');
  await whole();
  await click(page, 'cm-fn-pantP');
  await expect.poll(overlays).toEqual(['"overlay":"half"']);
});
