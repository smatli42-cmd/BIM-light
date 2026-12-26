// Prohlížečový test etapy 7 menu nábytku (docs/maketa-menu-nabytku.md: výklop, LED pásek, nohy z AI, šikmé nohy stolu;
// přepínač nabytek-menu) na ukázce vyklopy-nohy: výběr skutečnou myší v kresbě, změna obrázkem. Model jen čteme.
import { expect, test, type Page } from './base.ts';
import { frontPoint } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku 7';

const tap = (page: Page, ...ids: string[]) =>
  ids.reduce(async (p, id) => (await p, page.getByTestId(id).first().click()), Promise.resolve());
async function put(page: Page, id: string, value: string) {
  await page.getByTestId(id).fill(value);
  await page.getByTestId(id).press('Enter');
}
/** Snímek k porovnání s maketou: jen se zadanou složkou SNIMKY. */
async function shot(page: Page, name: string) {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}
async function clickFront(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
}

/** Ukázka s otevřeným editorem kusu daného označení. */
async function open(page: Page, mark: string, sample = 'vyklopy-nohy') {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}&flags=nabytek-menu`);
  await page.waitForFunction(() => !!window.__bim);
  const id = await page.evaluate(
    (m) => Object.values(window.__bim!.model().cabinets).find((q) => q.mark === m)!.id,
    mark,
  );
  // Dokončené načtení ukázky výběr jednou zruší, proto se vybírá, dokud nedrží.
  await expect(async () => {
    await page.evaluate((x) => window.__bim!.pickCabinets([x]), id);
    await page.evaluate(() => window.__bim!.setView(0.1, 120, 620));
    await expect(page.getByTestId('cabinet-open-editor')).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  return id;
}

const facts = (page: Page, id: string) =>
  page.evaluate((cid) => {
    const c = window.__bim!.model().cabinets[cid]!;
    return {
      hinges: c.boards.filter((b) => b.role === 'door').map((b) => b.hinge ?? 'left'),
      leds: c.fittings?.filter((f) => f.kind === 'led').length ?? 0,
      feet: c.fittings?.find((f) => f.kind === 'foot' || f.kind === 'base')?.kind ?? null,
      table: JSON.stringify(c.table ?? {}),
    };
  }, id);

test(`${T}: čelo výklopem a zpět, LED pásek na polici klikem`, async ({ page }) => {
  const id = await open(page, 'H1');
  expect((await facts(page, id)).hinges).toEqual(['top']);
  await clickFront(page, 450, 300);
  await tap(page, 'cm-group-cela');
  await expect(page.getByTestId('cm-fn-vyklop')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'cela');
  await tap(page, 'cm-fn-sklop');
  expect((await facts(page, id)).hinges).toEqual(['bottom']);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await facts(page, id)).hinges).toEqual(['top']);
  await tap(page, 'cm-back');
  await clickFront(page, 450, 300);
  await expect(page.getByTestId('cm-title')).toHaveText(/dvířka/i);
  await tap(page, 'cm-tab-nastavit');
  await shot(page, 'celo-nastavit');

  await tap(page, 'cm-unpick', 'cm-tab-pridat', 'cm-group-kovani');
  await shot(page, 'doplnky');
  await tap(page, 'cm-fn-led');
  // Bok skříňky zepředu: pásek na něj jde taky.
  await clickFront(page, 9, 200);
  await expect.poll(async () => (await facts(page, id)).leds).toBe(3);
  await shot(page, 'led-nastavit');
});

test(`${T}: komoda na nohách, podnož a zpět`, async ({ page }) => {
  const id = await open(page, 'K1');
  await tap(page, 'cm-group-sokl');
  await expect(page.getByTestId('cm-fn-nohySoustr')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'sokl');
  await put(page, 'cm-under-front', '60');
  await tap(page, 'cm-fn-podAi', 'cm-under-count-2');
  expect((await facts(page, id)).feet).toBe('base');
  await shot(page, 'sokl-podnoz');
  await tap(page, 'cm-fn-podAi');
  expect((await facts(page, id)).feet).toBeNull();
});

test(`${T}: šikmá kuželová noha stolu v Nastavit nohu, LED pod deskou`, async ({ page }) => {
  const id = await open(page, 'J1');
  await clickFront(page, 74, 30);
  await expect(page.getByTestId('cm-leg-tilt')).toHaveValue('10');
  await shot(page, 'noha');
  await put(page, 'cm-leg-tilt', '15');
  expect((await facts(page, id)).table).toContain('"legTilt":15');
  await page.getByTestId('cm-leg-ai').scrollIntoViewIfNeeded();
  await shot(page, 'noha-ai');
  await page
    .getByTestId('cabinet-menu')
    .getByRole('button', { name: /Vlásenková/ })
    .click();
  expect((await facts(page, id)).table).toContain('legTypeId');
  await tap(page, 'cm-unpick', 'cm-tab-pridat', 'cm-group-doplnky');
  await shot(page, 'stul-doplnky');
  await tap(page, 'cm-fn-led');
  expect((await facts(page, id)).leds).toBe(1);
});

test('nález uživatele 2026-12-26: z posuvných dveří klikem na výplň, výklop a sklopná', async ({ page }) => {
  const id = await open(page, 'A30', 'posuvne-dvere');
  const state = () =>
    page.evaluate((cid) => {
      const c = window.__bim!.model().cabinets[cid]!;
      const fronts = c.boards.filter((b) => b.gen?.startsWith('front:') && b.role !== 'drawerFront');
      return [!!c.sliding, ...new Set(fronts.map((b) => `${b.role} ${b.hinge ?? ''}`.trim()))];
    }, id);
  expect((await state())[0]).toBe(true);
  // První klik vybere přihrádku, druhý křídlo.
  await clickFront(page, 300, 1000);
  await expect(page.getByTestId('cm-title')).toHaveText(/přihrádka/i);
  await clickFront(page, 300, 1000);
  await expect(page.getByTestId('cm-title')).toHaveText(/křídlo/i);
  await tap(page, 'cm-tab-nastavit');
  await expect(page.getByTestId('cm-fn-posuvne')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'posuvne-kridlo');
  await tap(page, 'cm-fn-vypln');
  expect((await state())[0]).toBe(false);
  expect(await state()).toContain('filler');
  await tap(page, 'cm-fn-vyklop');
  expect(await state()).toContain('door top');
  await tap(page, 'cm-fn-sklop');
  expect(await state()).toContain('door bottom');
  await shot(page, 'posuvne-sklopna');
});
