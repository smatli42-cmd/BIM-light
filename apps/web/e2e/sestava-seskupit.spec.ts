// S1 sjednocení skupiny a sestavy (docs/navrh-skupina-sestava.md, přepínač sestava-seskupit): poloostrov
// v ukázce menu-skupiny je sestava – Upravit v editoru, Členové sestavy, ‹ Sestava a Esc; Ctrl+G nad
// samým nábytkem nabídne sestavu; skupinu ze samého nábytku převede tlačítko Převést na sestavu.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'navrh-skupina-sestava S1';
const clickModel = async (page: Page, x: number, y: number) => {
  const p = await page.evaluate(([px, py]) => window.__bim!.toPage(px!, py!), [x, y]);
  await page.mouse.click(p.x, p.y);
};
const assemblies = (page: Page) =>
  page.evaluate(() => Object.keys(window.__bim!.model().furnitureAssemblies).length);
const k9 = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().cabinets).find((c) => c.mark === 'K9')!.id);

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&ukazka=menu-skupiny');
  await page.evaluate(() => window.__bim!.setView(0.08, -50, 500));
});

test(`${T}: klik na poloostrov › Upravit v editoru otevře editor sestavy`, async ({ page }) => {
  await clickModel(page, 5300, 2580);
  const open = page.getByTestId('assembly-editor-open');
  await expect(open).toHaveText('Upravit v editoru');
  await open.click();
  await expect(page.getByTestId('cm-title')).toContainText('Poloostrov');
});

test(`${T}: Členové sestavy – klik vybere kus, ‹ Sestava a Esc vrátí sestavu`, async ({ page }) => {
  await clickModel(page, 5300, 2580);
  await page.getByTestId('group-member').first().click();
  await expect(page.getByTestId('assembly-back')).toContainText('Poloostrov');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('assembly-editor-open')).toBeVisible();
  await expect(page.getByTestId('assembly-back')).toHaveCount(0);
});

test(`${T}: Ctrl+G nad samým nábytkem nabídne sestavu`, async ({ page }) => {
  const id = await k9(page);
  await page.evaluate((x) => window.__bim!.pickCabinets([x]), id);
  await page.keyboard.press('Control+g');
  await expect(page.getByTestId('group-dialog-assembly')).toContainText('Vznikne nábytková sestava');
  await page.keyboard.press('Enter');
  await expect.poll(() => assemblies(page)).toBe(2);
});

test(`${T}: skupinu ze samého nábytku převede Převést na sestavu`, async ({ page }) => {
  const id = await k9(page);
  // group.create samý nábytek odmítá: stará skupina vznikne se stěnou, která se hned odebere.
  await page.evaluate((x) => {
    const h = window.__bim!;
    const [wall] = h.run('wall.chain', {
      storeyId: h.storeyId(),
      typeId: Object.keys(h.model().wallTypes)[0],
      points: [
        { x: 20000, y: 20000 },
        { x: 21000, y: 20000 },
      ],
    });
    const [g] = h.run('group.create', { memberIds: [x, wall], name: 'Stará' });
    h.run('group.setMembers', { groupId: g, remove: [wall] });
  }, id);
  await page.evaluate(() => window.__bim!.setView(0.08, -50, 500));
  await clickModel(page, 9000, 2600);
  await page.getByTestId('group-to-assembly').click();
  await expect.poll(() => assemblies(page)).toBe(2);
  await expect(page.getByTestId('assembly-editor-open')).toBeVisible();
});

const S3 = 'navrh-skupina-sestava S3';
const worktops = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().worktops).length);

test(`${S3}: Pracovní deska v editoru – deska vidět v editoru i v projektu`, async ({ page }) => {
  const before = await worktops(page);
  await clickModel(page, 5300, 2580);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-pracdeska').click();
  await page.locator('[data-testid^="asm-worktop-"][data-testid$="-x"]').first().click();
  await expect.poll(() => worktops(page)).toBe(before - 1);
  await page.getByTestId('cm-fn-pracDeska').click();
  await expect.poll(() => worktops(page)).toBe(before);
  await expect(page.getByTestId('asm-worktop-plan').first()).toBeVisible();
  await expect(page.getByTestId('worktop-thickness')).toBeVisible();
  await page.getByRole('button', { name: /^Zavřít Nábytková sestava/ }).click();
  const wt = await page.evaluate(() => Object.keys(window.__bim!.model().worktops).at(-1)!);
  await page.evaluate((id) => window.__bim!.pickWorktops([id]), wt);
  await expect(page.getByTestId('worktop-editor-open')).toHaveText('Upravit v editoru');
  await page.getByTestId('worktop-editor-open').click();
  await expect(page.getByTestId('worktop-thickness')).toBeVisible();
});

test(`${S3}: po Smazat desku jde Ctrl+klik vybrat dvě skříňky a + Pracovní deska vznikne jen nad nimi`, async ({
  page,
}) => {
  const before = await worktops(page);
  await clickModel(page, 5300, 2580);
  await page.getByTestId('assembly-editor-open').click();
  await page.getByTestId('cm-group-pracdeska').click();
  await page.locator('[data-testid^="asm-worktop-"]').first().click();
  await page.getByTestId('cm-delete').click();
  await expect.poll(() => worktops(page)).toBe(before - 1);
  await page.getByTestId('asm-small-plan').click();
  const tags = page.getByTestId('asm-stage-plan').locator('text.d-tagt');
  await tags.nth(0).click({ modifiers: ['Control'], force: true });
  await tags.nth(1).click({ modifiers: ['Control'], force: true });
  await page.getByTestId('cm-fn-pracDeska').click();
  await expect.poll(() => worktops(page)).toBe(before);
  const n = await page.evaluate(() => {
    const w = Object.values(window.__bim!.model().worktops).at(-1)!;
    return w.cabinetIds.length;
  });
  expect(n).toBe(2);
});
