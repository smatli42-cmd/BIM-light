// Prohlížečový test k chybě od uživatele (náhled stresni-okna, verze c90c80cc, 2026-12-12): „střešní okna
// pořád nejdou vkládat do střechy, ale pouze do stěny; v editoru typu je ve 3D i v půdorysu okno ve stěně“.
// Rozhodl Code 48 (jako Revit / Archicad): o hostiteli rozhoduje typ – střešní typ jde jen do střechy z každé
// cesty, kudy se k němu dá dojít. Každý test kliká jako uživatel.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'STAV-okna-dvere RC 48 (chyba od uživatele 2026-12-12)';

const count = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return { roof: Object.keys(m.slabOpenings).length, wall: Object.keys(m.openings).length };
  });

/** Editor typů › Členění a otevírání › Upravit členění… */
async function toGraphic(page: Page) {
  await page.getByTestId('fp-sec-grid-head').click();
  await page.getByTestId('window-edit').click();
}

async function open(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?ukazka=stresni-okna');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.06, 150, 700));
}

test(`${P}: cesta 1 – nástroj Okno › Typ O1 (střešní) přepne na Střešní okno a klik vloží okno do střechy`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-window').click();
  const sel = page.getByTestId('new-window-type');
  const roofOption = sel.locator('option', { hasText: 'O1 – Střešní okno' });
  await expect(roofOption).toHaveCount(1);
  await sel.selectOption({ value: (await roofOption.getAttribute('value'))! });
  await expect.poll(() => page.evaluate(() => window.__bim!.tool())).toBe('roofWindow');
  await expect(page.getByTestId('roof-window-new-type')).toHaveValue(
    await page.evaluate(
      () => Object.values(window.__bim!.model().windowTypes).find((t) => t.mark === 'O1')!.id,
    ),
  );
  const before = await count(page);
  await clickAt(page, 2500, 3200);
  await expect.poll(() => count(page)).toEqual({ roof: before.roof + 1, wall: before.wall });
});

test(`${P}: cesta 2 – šablona střešního okna v nástroji Okno přepne na Střešní okno (ne do stěny)`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-window').click();
  // Výlez už v projektu je (O3) – šablona „kyvné“ je typ O1; šablony bez typu jsou ve skupině střešních oken.
  const values = await page
    .getByTestId('new-window-type')
    .locator('optgroup[label^="Střešní"] option')
    .evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
  expect(values.length).toBeGreaterThan(0);
  expect(values.every((v) => v.startsWith('r:'))).toBe(true);
  // Ve skupinách pro stěnu žádný střešní typ.
  const wallTexts = await page
    .getByTestId('new-window-type')
    .locator('optgroup:not([label^="Střešní"]) option')
    .allTextContents();
  expect(wallTexts.some((t) => t.includes('Střešní'))).toBe(false);
});

test(`${P}: cesta 3 – okno ve stěně: info box › Typ nenabídne střešní typ`, async ({ page }) => {
  await open(page);
  // Stěna vedle domu a okno do ní nástrojem Okno (klik jako uživatel).
  await page.evaluate(() => {
    const b = window.__bim!;
    const m = b.model();
    const storeyId = Object.keys(m.storeys)[0];
    const typeId = Object.values(m.wallTypes)[0]!.id;
    b.run('wall.create', {
      storeyId,
      typeId,
      path: { kind: 'line', start: { x: 0, y: -1500 }, end: { x: 4000, y: -1500 } },
    });
    b.setView(0.1, 300, 400);
  });
  await page.getByTestId('tool-window').click();
  await page.getByTestId('new-window-type').selectOption({ label: 'Okno jednokřídlé (900 × 1200)' });
  const before = await count(page);
  await clickAt(page, 2000, -1500);
  await expect.poll(() => count(page)).toEqual({ roof: before.roof, wall: before.wall + 1 });
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2000, -1500);
  const sel = page.getByTestId('window-type-select');
  await expect(sel).toBeVisible();
  const texts = await sel.locator('option').allTextContents();
  expect(texts.some((t) => t.includes('Střešní'))).toBe(false);
});

test(`${P}: cesta 4 – vybrané střešní okno › Upravit typ: editor typů má skupinu Střešní okna, řez střechou`, async ({
  page,
}) => {
  await open(page);
  // Okno do střechy nástrojem Střešní okno, pak ho Výběrem vybrat (klik do jeho značky).
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await expect.poll(() => count(page)).toEqual({ roof: 5, wall: 0 });
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await expect(page.getByTestId('sel-roof-window')).toBeVisible();
  await page.getByTestId('roof-window-edit-type').click();
  await expect(page.locator('.ts-list h5', { hasText: 'Střešní okna' })).toBeVisible();
  // Náhled typu je ve střeše: má řez střechou, půdorys ve stěně ne.
  await expect(page.getByTestId('type-view-pl')).toHaveCount(0);
  await page.getByTestId('type-view-sc').click();
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 'sc');
  // Grafický editor: 3D náhled ve střeše, pod ním půdorys ve střeše.
  await toGraphic(page);
  await page.getByTestId('we-view-3d').click();
  await expect(page.getByTestId('window-preview-3d')).toBeVisible();
  await expect(page.getByTestId('window-plan-preview')).toContainText('střešní okno ve střeše');
});

test(`STAV-okna-dvere RC 49: editor typu – vnitřní obložení (materiál z knihovny, tloušťka) a zapuštěná montáž`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('roof-window-edit-type').click();
  const fields = page.getByTestId('window-type-fields');
  // Střešní typ nemá části okna ve stěně (parapety, osazení v tloušťce stěny).
  await expect(fields.getByTestId('fp-sec-sills-head')).toHaveCount(0);
  await expect(fields.getByTestId('fp-sec-place-head')).toHaveCount(0);
  await fields.getByTestId('fp-sec-lining-head').click();
  const mat = fields.getByTestId('tf-lining-material');
  await expect(mat.locator('option:checked')).toHaveText('Sádrokarton (výchozí)');
  await mat.selectOption({ label: 'Dřevo' });
  const thick = fields.getByTestId('tf-liningT');
  await thick.fill('18');
  await thick.press('Enter');
  await fields.getByTestId('fp-sec-mount-head').click();
  await fields.getByTestId('tf-mount-recessed').click();
  const spec = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      const t = Object.values(m.windowTypes).find((x) => x.mark === 'O1')!;
      return {
        mat: m.materials[t.roof?.lining?.materialId ?? '']?.name,
        t: t.roof?.lining?.thickness,
        mount: t.roof?.mount,
      };
    });
  await expect.poll(spec).toEqual({ mat: 'Dřevo', t: 18, mount: 'recessed' });
});

test(`STAV-okna-dvere RC 49 (připomínka koordinátora 2026-12-12): grafický editor střešního typu nemá sekci „Ve stěně“ ani tvar horní hrany`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('roof-window-edit-type').click();
  await toGraphic(page);
  const panel = page.getByTestId('window-editor-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('h3', { hasText: 'Ve stěně' })).toHaveCount(0);
  for (const id of ['we-frameless', 'we-overlap', 'we-sill-outer', 'we-sill-inner', 'we-shape'])
    await expect(panel.getByTestId(id)).toHaveCount(0);
  // Rám, kování a rozměr otvoru zůstávají.
  await expect(panel.getByTestId('we-width')).toBeVisible();
  await expect(panel.getByTestId('we-handle')).toBeVisible();
});

test(`STAV-okna-dvere RC 49 (připomínka uživatele 2026-12-12 „prvky nejsou uzavřené“): 3D náhled typu zevnitř – snímek ostění s obložením`, async ({
  page,
}, info) => {
  await open(page);
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('roof-window-edit-type').click();
  await toGraphic(page);
  await page.getByTestId('we-view-3d').click();
  const view = page.getByTestId('window-preview-3d');
  await expect(view).toBeVisible();
  await page.waitForTimeout(500);
  const shot = await view.screenshot({ path: info.outputPath('3d-zevnitr.png') });
  await info.attach('3d-zevnitr', { body: shot, contentType: 'image/png' });
  // Snímek není prázdný (náhled se vykreslil).
  expect(shot.length).toBeGreaterThan(5000);
});
