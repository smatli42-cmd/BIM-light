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

/** Otevře sekci panelu nebo editoru, pokud otevřená není. */
async function section(page: Page, id: string) {
  const head = page.getByTestId(`fp-sec-${id}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

/** Vybrané okno › Typ › Upravit typ… */
async function editType(page: Page) {
  await section(page, 'type');
  await page.getByTestId('window-open-types').click();
}

/** Nabídka typů v panelu nástroje: skupina podle nadpisu. */
const group = (page: Page, head: string) => page.locator('.wnp-types section', { hasText: head });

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
  await page.getByTestId('new-window-type').click();
  await group(page, 'Střešní okna').getByTestId('new-window-type-O1').click();
  await expect.poll(() => page.evaluate(() => window.__bim!.tool())).toBe('roofWindow');
  await expect(page.getByTestId('infobox-title')).toHaveText('Nové střešní okno');
  await expect(page.getByTestId('new-window-type')).toContainText('O1');
  const before = await count(page);
  await clickAt(page, 2500, 3200);
  await expect.poll(() => count(page)).toEqual({ roof: before.roof + 1, wall: before.wall });
});

test(`${P}: cesta 2 – šablona střešního okna v nástroji Okno přepne na Střešní okno (ne do stěny)`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-window').click();
  await page.getByTestId('new-window-type').click();
  // Výlez už v projektu je (O3) – střešní typy a šablony jsou jen ve skupině střešních oken.
  await expect(group(page, 'Střešní okna').getByRole('menuitemradio').first()).toBeVisible();
  const wall = await page
    .locator('.wnp-types section')
    .filter({ hasNotText: 'Střešní okna' })
    .getByRole('menuitemradio')
    .allTextContents();
  expect(wall.length).toBeGreaterThan(0);
  expect(wall.some((t) => t.includes('Střešní'))).toBe(false);
});

test(`${P}: cesta 3 – okno ve stěně: panel › Typ nenabídne střešní typ`, async ({ page }) => {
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
  await page.getByTestId('new-window-type').click();
  await page.getByTestId('new-window-type-okno-1k').click();
  const before = await count(page);
  await clickAt(page, 2000, -1500);
  await expect.poll(() => count(page)).toEqual({ roof: before.roof, wall: before.wall + 1 });
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2000, -1500);
  await page.getByTestId('window-type-select').click();
  const texts = await page.locator('.wnp-types').getByRole('menuitemradio').allTextContents();
  expect(texts.length).toBeGreaterThan(0);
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
  await expect(page.getByTestId('infobox-title')).toContainText('Střešní okno');
  await editType(page);
  await expect(page.locator('.ts-list h5', { hasText: 'Střešní okna' })).toBeVisible();
  // Náhled typu je ve střeše: má řez střechou, půdorys ve stěně ne.
  await expect(page.getByTestId('type-view-pl')).toHaveCount(0);
  await page.getByTestId('type-view-sc').click();
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 'sc');
  // Členění s nástroji a 3D náhled ve střeše.
  await section(page, 'grid');
  await expect(page.getByTestId('grid-tool-cols')).toBeVisible();
  await page.getByTestId('type-view-d3').click();
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-view', 'd3');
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
  await editType(page);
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

test(`STAV-okna-dvere RC 49 (připomínka koordinátora 2026-12-12): střešní typ nemá části okna ve stěně ani tvar horní hrany`, async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await editType(page);
  const fields = page.getByTestId('window-type-fields');
  for (const id of ['place', 'sills', 'lintel'])
    await expect(fields.getByTestId(`fp-sec-${id}-head`)).toHaveCount(0);
  await section(page, 'dims');
  await expect(fields.locator('[data-testid^="tf-shape"]')).toHaveCount(0);
  // Rám, kování a rozměr otvoru zůstávají.
  await expect(fields.getByTestId('tf-width')).toBeVisible();
  await expect(fields.getByTestId('fp-sec-frame-head')).toBeVisible();
  await expect(fields.getByTestId('fp-sec-hw-head')).toBeVisible();
});

test(`STAV-okna-dvere RC 49 (připomínka uživatele 2026-12-12 „prvky nejsou uzavřené“): 3D náhled typu zevnitř – snímek ostění s obložením`, async ({
  page,
}, info) => {
  await open(page);
  await page.getByTestId('tool-roofWindow').click();
  await clickAt(page, 2500, 3200);
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2500, 3200);
  await editType(page);
  await page.getByTestId('type-view-d3').click();
  await page.getByTestId('type-side-inside').click();
  const view = page.locator('.ts-stage .fp-figure');
  await expect(view.locator('svg')).toBeVisible();
  const shot = await view.screenshot({ path: info.outputPath('3d-zevnitr.png') });
  await info.attach('3d-zevnitr', { body: shot, contentType: 'image/png' });
  // Snímek není prázdný (náhled se vykreslil).
  expect(shot.length).toBeGreaterThan(5000);
});
