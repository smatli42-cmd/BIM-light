// Prohlížečový test etapy 6 menu nábytku (docs/maketa-menu-nabytku.md, sestava a pracovní deska):
// linka z obrázku do půdorysu, kusy, společný díl, deska s rohem a spojem, spotřebiče. Skutečnou myší, model jen čteme.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku 6';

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
const state = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const top = Object.values(m.worktops)[0];
    const items = Object.values(
      (m as unknown as { items: Record<string, { mount?: { kind: string } }> }).items,
    );
    return {
      assemblies: Object.values(m.furnitureAssemblies).map((a) => a.memberIds.length),
      cabinets: Object.values(m.cabinets).filter((c) => !c.shared).length,
      shared: Object.values(m.cabinets).flatMap((c) => (c.shared ? [c.shared.kind] : [])),
      top: top && {
        joints: top.joints,
        corners: top.corners?.map((c) => c.radius),
        cuts: top.cutouts?.length,
      },
      slots: items.filter((x) => x.mount?.kind === 'slot').length,
      items: items.length,
    };
  });

/** Bod v pohledu editoru sestavy podle poměru k obálce kresby desky. */
async function onTop(page: Page, fx: number) {
  const box = (await page.getByTestId('asm-stage-front').boundingBox())!;
  return { x: box.x + 92 + (box.width - 128) * fx, y: box.y + box.height * 0.72 };
}

test(`${T}: Nový kus › Kuchyňská linka klikem do půdorysu, jeden krok Zpět`, async ({ page }) => {
  await openFlag(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 350));
  await page
    .getByTestId('palette')
    .getByTestId(/^pal-(tool-newFurniture|furniture)$/)
    .click();
  await tap(page, 'cm-new-tab-sestavy');
  await shot(page, 'novy-kus-sestavy');
  await tap(page, 'cm-new-d_sestava');
  await put(page, 'cm-new-width', '2400');
  await moveTo(page, 1000, 1000);
  await shot(page, 'novy-kus-linka');
  await clickAt(page, 1000, 1000);
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
  expect(await state(page)).toMatchObject({ assemblies: [8], cabinets: 8, top: { joints: [] } });
  await expect(page.getByTestId('cm-title')).toHaveText('Kuchyňská linka');
  await shot(page, 'sestava-prehled');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await state(page)).cabinets).toBe(0);
});

/** Ukázka linka, otevřený editor rovné linky u stěny. */
async function openLine(page: Page) {
  await openFlag(page, '&ukazka=linka');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 550));
  await clickAt(page, 2200, 3500);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
}

test(`${T}: kusy – výběr v seznamu, Doprava, společná deska z rozdělaného rozsahu přes celou sestavu`, async ({
  page,
}) => {
  await openLine(page);
  await shot(page, 'sestava-linka');
  await tap(page, 'cm-group-kusy');
  await shot(page, 'kusy');
  await page.locator('[data-testid^="asm-row-"]').first().click();
  await expect(page.getByTestId('asm-piece-width')).toBeVisible();
  await shot(page, 'kus');
  await tap(page, 'asm-move-right');
  await tap(page, 'cm-tab-pridat');
  await shot(page, 'kus-pridat');
  await tap(page, 'cm-fn-pridatKus');
  await shot(page, 'nova-skrinka');
  await tap(page, 'cm-crumb', 'cm-group-spolecne');
  await shot(page, 'spolecne');
  await tap(page, 'asm-span-range', 'cm-fn-sKryci');
  await expect(page.getByTestId('cm-tool')).toContainText('první kus');
  await shot(page, 'spolecny-nastroj');
  await tap(page, 'cm-range-all');
  await expect.poll(async () => (await state(page)).shared).toEqual(['plinth', 'topCover']);
  await expect(page.getByTestId('shared-from')).toBeVisible();
  await shot(page, 'spolecny-dil');
});

test(`${T}: pracovní deska – roh, spoj v řadě a výřez klikem`, async ({ page }) => {
  await openLine(page);
  await tap(page, 'cm-group-pracdeska');
  await shot(page, 'deska-skupina');
  await page.locator('[data-testid^="asm-worktop-"]').first().click();
  await expect(page.getByTestId('worktop-overhang-front')).toBeVisible();
  await shot(page, 'deska');
  await tap(page, 'cm-set-rohy', 'top-corner-1');
  await put(page, 'top-radius', '80');
  await expect.poll(async () => (await state(page)).top?.corners?.length).toBe(2);
  await shot(page, 'deska-rohy');
  await tap(page, 'cm-back', 'cm-set-spoje');
  await put(page, 'top-joint-1', '1200');
  await expect.poll(async () => (await state(page)).top?.joints).toEqual([1200]);
  await shot(page, 'deska-spoje');
  await tap(page, 'cm-back', 'cm-set-vyrezy', 'cm-fn-vyrez');
  const cuts = (await state(page)).top?.cuts ?? 0;
  const p = await onTop(page, 0.9);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await state(page)).top?.cuts).toBe(cuts + 1);
  await tap(page, 'asm-small-plan');
  await shot(page, 'deska-vyrezy');
});

test(`${T}: vestavby – trouba do vybrané skříňky, varná deska na desku, nastavení sestavy`, async ({
  page,
}) => {
  await openLine(page);
  await tap(page, 'cm-group-vestavby');
  await shot(page, 'vestavby');
  const slots = (await state(page)).slots;
  await tap(page, 'cm-fn-mikro');
  await page.locator('[data-testid^="asm-into-"]').first().click();
  await expect.poll(async () => (await state(page)).slots).toBe(slots + 1);
  await shot(page, 'vestavby-skrinka');
  await tap(page, 'cm-crumb', 'cm-pal-varna');
  const face = page.getByTestId('cab-face-stage');
  await expect(face).toBeVisible();
  await shot(page, 'varna-nastroj');
  const box = (await face.boundingBox())!;
  const n = (await state(page)).items;
  await page.mouse.move(box.x + box.width * 0.75 - 8, box.y + box.height / 2, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 4 });
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).items).toBe(n + 1);
  await expect(page.getByTestId('cm-item-left')).toBeVisible();
  await shot(page, 'varna');
  await tap(page, 'cm-crumb', 'cm-tab-nastavit');
  await shot(page, 'nastavit');
  for (const id of ['materialy', 'vykres', 'vypisy']) {
    await tap(page, `cm-set-${id}`);
    await shot(page, `nastavit-${id}`);
    await tap(page, 'cm-back');
  }
});

/** Ukázka linka v půdorysu, klik na věc a tlačítko, které otevře její editor. */
async function openAt(page: Page, x: number, y: number, button: string) {
  await openFlag(page, '&ukazka=linka');
  await page.setViewportSize({ width: 1366, height: 768 });
  // Plátno na změnu okna reaguje až v dalším snímku a pohled při tom posune (Viewport.resize); dřív se nekliká.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))),
  );
  await page.evaluate(() => window.__bim!.setView(0.08, 50, 450));
  await clickAt(page, x, y);
  await page.getByTestId(button).click();
}

test(`${T}: linka do L – roh desky na pokos a na tupo obrázkem`, async ({ page }) => {
  await openAt(page, 1000, 300, 'assembly-editor-open');
  await tap(page, 'cm-group-pracdeska', 'cm-fn-spojP');
  const kinds = () =>
    page.evaluate(() =>
      Object.values(window.__bim!.model().worktops).flatMap((w) => (w.junctions ?? []).map((j) => j.kind)),
    );
  await expect.poll(kinds).toEqual(['miter']);
  await shot(page, 'deska-roh-L');
  await page.locator('[data-testid^="top-junction-"][data-testid$="-butt"]').first().click();
  await expect.poll(kinds).toEqual(['butt']);
});

test(`${T}: jediná skříňka – Pracovní deska založí sestavu jedním krokem Zpět`, async ({ page }) => {
  await openAt(page, 5500, 300, 'cabinet-open-editor');
  const before = (await state(page)).assemblies.length;
  await tap(page, 'cm-group-vestavby', 'cm-fn-pracDeska');
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
  expect((await state(page)).assemblies).toHaveLength(before + 1);
  await shot(page, 'jedina-skrinka');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await state(page)).assemblies.length).toBe(before);
});
