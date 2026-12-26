// Výběr víc kusů v editoru sestavy cestou myši (navrh-skupina-sestava S3, hlášení uživatele 2026-12-21: po smazání
// desky nešly vybrat skříňky pro novou desku). Klik a tah jdou přes page.mouse s držením Ctrl / Shift – ne přes
// příkaz ani dispatchEvent – a test kontroluje, co uživatel vidí (zvýraznění v kresbě), i výsledek v modelu.
// Navíc dlužné cesty S3: značka spoje v editoru a Seskupit a upravit v editoru.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const S3 = 'navrh-skupina-sestava S3';
const BOX = 'standard-rucni-kresleni 2.7a';
const front = (page: Page) => page.getByTestId('asm-stage-front');
const picked = (page: Page) => front(page).locator('.d-selp');
const worktops = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().worktops).length);
const lastWorktopIds = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const w = Object.values(m.worktops).at(-1)!;
    return [...w.cabinetIds].sort();
  });

/** Id kusu sestavy podle pořadí (spodní řada zleva, pak rameno T, nakonec horní) – stejné kusy mají stejné označení. */
const pieceId = (page: Page, n: number) =>
  page.evaluate((i) => {
    const m = window.__bim!.model();
    const [a] = window.__bim!.query('assembly.list', {}) as { id: string; members: { id: string }[] }[];
    return m.cabinets[a!.members[i - 1]!.id]!.id;
  }, n);

/** Bod v těle skříňky v čele: pod středem jejího štítku (obdélník štítku stojí nad středem kusu). */
async function body(page: Page, n: number) {
  const tag = front(page).locator(`g.asm-tag[data-piece="${await pieceId(page, n)}"]`);
  const b = (await tag.locator('rect').boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + 90 };
}

/** Klik do těla skříňky s drženou klávesou (Control / Shift) jako myší. */
async function clickPiece(page: Page, n: number, key?: 'Control' | 'Shift') {
  const p = await body(page, n);
  if (key) await page.keyboard.down(key);
  await page.mouse.click(p.x, p.y);
  if (key) await page.keyboard.up(key);
}

/** Tah myší z bodu a do bodu b (výběr oknem) s drženou klávesou. */
async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }, key?: 'Shift') {
  if (key) await page.keyboard.down(key);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await expect(front(page).getByTestId('asm-box')).toBeVisible();
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}

/** Poloostrov v editoru sestavy bez pracovní desky (uživatel ji smazal křížkem). */
async function editorWithoutWorktop(page: Page) {
  await openFlag(page, '&ukazka=menu-skupiny');
  await page.evaluate(() => window.__bim!.setView(0.08, -50, 500));
  const p = await page.evaluate(() => window.__bim!.toPage(5300, 2580));
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('assembly-editor-open').click();
  const before = await worktops(page);
  await page.getByTestId('cm-group-pracdeska').click();
  await page.locator('[data-testid^="asm-worktop-"][data-testid$="-x"]').first().click();
  await expect.poll(() => worktops(page)).toBe(before - 1);
  return before - 1;
}

test(`${S3}: po smazání desky Ctrl+klik myší v čele zvýrazní obě skříňky, deska je přes obě`, async ({
  page,
}) => {
  const n = await editorWithoutWorktop(page);
  await clickPiece(page, 1);
  await clickPiece(page, 2, 'Control');
  await expect(picked(page)).toHaveCount(2);
  await expect(page.getByTestId('hint')).toContainText('Vybráno 2');
  await clickPiece(page, 3, 'Shift');
  await expect(picked(page)).toHaveCount(3);
  await clickPiece(page, 3, 'Control');
  await expect(picked(page)).toHaveCount(2);
  await page.getByTestId('cm-fn-pracDeska').click();
  await expect.poll(() => worktops(page)).toBe(n + 1);
  expect(await lastWorktopIds(page)).toEqual([await pieceId(page, 1), await pieceId(page, 2)].sort());
  // Nová deska je vybraná; smazaná košem z výběru zmizí – Ctrl+klik pak počítá jen skutečné kusy.
  await page.getByTestId('cm-delete').click();
  await expect.poll(() => worktops(page)).toBe(n);
  await clickPiece(page, 1, 'Control');
  await clickPiece(page, 2, 'Control');
  await expect(page.getByTestId('hint')).toContainText('Vybráno 2');
});

test(`${BOX}: okno zleva vybere celé kusy, okno zprava i protnuté, Shift přidá; díra → hláška; Ctrl+A a Esc`, async ({
  page,
}) => {
  const n = await editorWithoutWorktop(page);
  const [a1, a2] = [await body(page, 1), await body(page, 2)];
  const floor = (await front(page).boundingBox())!;
  const bottom = floor.y + floor.height - 8;
  // Zleva doprava od rohu nad kus 1 po spáru za kus 2: celé uvnitř jsou kus 1, kus 2 a odkládací deska kus 7
  // nad nimi; kus 3 a z boku vidět rameno T (kus 5, kus 6) sahají za spáru, takže ne.
  const half = (a2.x - a1.x) / 2;
  await drag(page, { x: a1.x - half - 12, y: a1.y - 120 }, { x: a2.x + half + 3, y: bottom });
  await expect(picked(page)).toHaveCount(3);
  await expect(page.getByTestId('hint')).toContainText('Vybráno 3');
  await page.keyboard.press('Escape');
  await expect(picked(page)).toHaveCount(0);
  // Zprava doleva jen kousek do kus 4 (za ní nic neleží): protnutá stačí. Shift + okno zprava v kus 1 přidá.
  const a4 = await body(page, 4);
  await drag(page, { x: a4.x + 20, y: a4.y + 20 }, { x: a4.x - 20, y: a4.y - 20 });
  await expect(picked(page)).toHaveCount(1);
  await drag(page, { x: a1.x + 20, y: a1.y + 20 }, { x: a1.x - 20, y: a1.y - 20 }, 'Shift');
  await expect(picked(page)).toHaveCount(2);
  // Mezi kus 1 a kus 4 jsou nevybrané kus 2 a kus 3: deska nevznikne a hláška řekne proč.
  await page.getByTestId('cm-fn-pracDeska').click();
  const toast = page.getByText(/souvislou řadu/);
  await expect(toast).toContainText(/jsou nevybrané skříňky A\d+\.1, A\d+\.1/);
  expect(await worktops(page)).toBe(n);
  // Ctrl+A vybere všechny kusy; Esc výběr zruší.
  await page.keyboard.press('Control+a');
  await expect(page.getByTestId('hint')).toContainText(/Vybráno \d+/);
  await page.keyboard.press('Escape');
  await expect(picked(page)).toHaveCount(0);
});

test(`${S3}: klik na značku spoje vybrané desky v půdorysu editoru nabídne druh spoje a změní ho`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=menu-skupiny');
  await page.evaluate(() => window.__bim!.setView(0.08, -50, 500));
  const p = await page.evaluate(() => window.__bim!.toPage(5300, 2580));
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-pracdeska').click();
  await page.locator('[data-testid^="asm-worktop-"]').first().click();
  await page.getByTestId('asm-small-plan').click();
  const mark = page.getByTestId('asm-junction-mark').first();
  await mark.click();
  const menu = page.getByTestId('asm-junction-menu');
  await expect(menu).toBeVisible();
  const json = () =>
    page.evaluate(() => JSON.stringify(Object.values(window.__bim!.model().worktops).at(-1)));
  const before = await json();
  await menu.locator('button[aria-pressed="false"]').first().click();
  await expect(menu).toHaveCount(0);
  await expect.poll(json).not.toBe(before);
});

test(`${S3}: deska mimo sestavu – Seskupit a upravit v editoru založí sestavu a otevře editor s deskou`, async ({
  page,
}) => {
  await openFlag(page, '&ukazka=menu-skupiny');
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().furnitureAssemblies).length);
  const before = await count();
  // Deska nad samostatnou skříňkou K9 (není v sestavě ani ve skupině).
  const id = await page.evaluate(() => {
    const k9 = Object.values(window.__bim!.model().cabinets).find((c) => c.mark === 'K9')!.id;
    window.__bim!.run('worktop.create', { cabinetIds: [k9] });
    return Object.keys(window.__bim!.model().worktops).at(-1)!;
  });
  await page.evaluate((x) => window.__bim!.pickWorktops([x]), id);
  const open = page.getByTestId('worktop-editor-open');
  await expect(open).toHaveText('Seskupit a upravit v editoru');
  await open.click();
  await expect.poll(count).toBe(before + 1);
  await expect(page.getByTestId('worktop-thickness')).toBeVisible();
});
