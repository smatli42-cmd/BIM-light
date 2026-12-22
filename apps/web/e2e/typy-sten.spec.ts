// Prohlížečové testy: okno Editor typů a skladba typu stěny (plán stěn Z1, rozhodnutí 2026-11-26).
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, wall } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

async function openType(page: Page, name: string) {
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-search').fill(name);
  await rows(page).first().click();
}
const rows = (page: Page) => page.getByTestId('type-editor-dialog').locator('.fp-type');
async function fill(page: Page, testid: string, v: string) {
  await page.getByTestId(testid).fill(v);
  await page.getByTestId(testid).press('Enter');
}

const typeByName = async (page: Page, name: string) =>
  Object.values((await model(page)).wallTypes).find((t) => t.name === name);

test.describe('plán stěn Z1 / okno Editor typů', () => {
  test('seznam typů z knihovny, hledání a Použití', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await page.getByTestId('tab-types').click();
    await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
    await expect(rows(page)).toHaveCount(8);
    await page.getByTestId('type-search').fill('Zdivo 300');
    await expect(rows(page)).toHaveCount(1);
    await rows(page).click();
    await expect(page.getByTestId('type-use')).toContainText('1 kus v projektu');
    await expect(page.getByTestId('type-preview')).toBeVisible();
  });

  test('editor: přidat vrstvu zvětší tloušťku, smazat ji vrátí; součet se ukáže', async ({ page }) => {
    await openType(page, 'Obvodová');
    const total = page.getByTestId('layer-total');
    await expect(total).toContainText('465 mm');
    await page.getByTestId('layer-add').click();
    await expect(total).toContainText('475 mm');
    // Nová vrstva je vybraná: tloušťku má ve svém řádku, smazání pod ním.
    const row = page.locator('[data-testid^=layer-row-].on');
    await row.getByRole('textbox').fill('20');
    await row.getByRole('textbox').press('Enter');
    await expect(total).toContainText('485 mm');
    await page.getByTestId('layer-remove').click();
    await expect(total).toContainText('465 mm');
  });

  test('typ bez jádra: „líc jádra“ se nenabízí', async ({ page }) => {
    await openType(page, 'Obvodová');
    await page.getByTestId('fp-sec-ref-head').click();
    await expect(page.getByTestId('type-refline-core-face')).toBeVisible();
    // Jádro je prostřední vrstva ze tří.
    await page.getByTestId('fp-sec-layers-head').click();
    await page.getByTestId('layer-no-2').click();
    if (!(await page.getByTestId('layer-detail').count())) await page.getByTestId('layer-no-2').click();
    await page.getByTestId('layer-function-insulation').click();
    await expect(page.getByTestId('type-refline-core-face')).toHaveCount(0);
  });

  test('duplikovat a smazat použitý typ s náhradou', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await openType(page, 'Zdivo 300');
    await page.getByTestId('window-type-duplicate').click();
    expect(await typeByName(page, 'Zdivo 300 (2)')).toBeTruthy();
    // Kopie se v okně hned vybere (jako v Revitu); smazat původní typ = vybrat ho v seznamu.
    await expect(page.getByTestId('type-name')).toHaveValue('Zdivo 300 (2)');
    await rows(page).filter({ hasNotText: '(2)' }).first().click();
    await page.getByTestId('type-more').click();
    await page.getByTestId('type-delete-replace').click();
    expect(await typeByName(page, 'Zdivo 300')).toBeUndefined();
    const m = await model(page);
    const w = Object.values(m.elements)[0]!;
    expect(m.wallTypes[w.typeId]).toBeTruthy();
  });

  test('vyčistit nepoužité a načíst typ z knihovny zpět', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await page.getByTestId('tab-types').click();
    await page.getByTestId('type-more').click();
    await page.getByTestId('type-purge').click();
    await page.getByTestId('type-search').fill('');
    await expect(rows(page)).toHaveCount(1);
    await page.getByTestId('window-type-new').click();
    await page.getByTestId('type-template-drywall-100').click();
    await expect(page.getByTestId('type-name')).toHaveValue('SDK příčka 100');
    expect((await typeByName(page, 'SDK příčka 100'))?.source?.itemId).toBe('drywall-100');
  });

  test('rozhodnutí 2026-11-26: okno se otevře ze záložky Typ vybrané stěny na jejím typu, Esc zavře', async ({
    page,
  }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await clickAt(page, 2000, 150);
    await page.getByTestId('ib-type').click();
    await page.getByTestId('open-type-editor').click();
    await expect(page.getByTestId('type-name')).toHaveValue('Zdivo 300');
    // Okna a dveře (etapa 4): záložka je zapnutá, nabídne nový typ ze šablony.
    await page.getByRole('tab', { name: 'Okna a dveře' }).click();
    await expect(page.getByTestId('window-type-new')).toBeVisible();
    await page.getByTestId('window-type-new').press('Escape');
    await expect(page.getByTestId('type-editor-dialog')).toHaveCount(0);
  });

  test('rozhodnutí 2026-11-26: nový typ se v okně hned vybere a upravuje', async ({ page }) => {
    await page.getByTestId('tab-types').click();
    await page.getByTestId('window-type-new').click();
    await page.getByTestId('type-template-blank').click();
    await expect(page.getByTestId('type-name')).toHaveValue('Nový typ');
    await fill(page, 'tl-l0', '250');
    await expect(page.getByTestId('layer-total')).toContainText('250 mm');
    await page.getByTestId('type-editor-close').click();
    await expect(page.getByTestId('type-editor-dialog')).toHaveCount(0);
  });

  test('koncepce rozhraní 11a / krok 2: náhled Řez / Celá výška / 3D, klik na vrstvu ji vybere v seznamu', async ({
    page,
  }) => {
    await openType(page, 'Obvodová');
    const preview = page.getByTestId('type-preview');
    await expect(preview).toHaveAttribute('data-view', 'sc');
    await page.locator('.ts-stage [data-d~="l3"]').first().click({ force: true });
    await expect(page.getByTestId('layer-no-3')).toHaveAttribute('aria-pressed', 'true');
    for (const view of ['vy', 'pl', 'd3']) {
      await page.getByTestId(`type-view-${view}`).click();
      await expect(preview).toHaveAttribute('data-view', view);
    }
    await page.getByTestId('layer-no-2').click();
    await expect(page.getByTestId('layer-no-2')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('layer-no-3')).toHaveAttribute('aria-pressed', 'false');
  });

  test('koncepce rozhraní 11a / krok 3: společná skladba – přiřadit, sdílí dva typy, Použít pro', async ({
    page,
  }) => {
    await openType(page, 'Zdivo 300');
    await page.getByTestId('composition-select').selectOption({ label: 'Obvodová zateplená 465' });
    await expect(page.getByTestId('layer-total')).toContainText('465 mm');
    await expect(page.getByTestId('composition-shared')).toContainText('Skladbu sdílí 2 typy');
    await page.getByTestId('fp-sec-props-head').click();
    await expect(page.getByTestId('composition-use-wall')).toBeDisabled();
    await page.getByTestId('composition-use-roof').check();
    const m = await model(page);
    const c = Object.values(m.compositions).find((x) => x.name === 'Obvodová zateplená 465')!;
    expect(c.use).toEqual({ wall: true, slab: false, roof: true });
  });

  test('vybraná stěna: změna typu v panelu Vlastnosti', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await clickAt(page, 2000, 150);
    const t = await typeByName(page, 'ŽB stěna 200');
    await page.getByTestId('sel-type').selectOption(t!.id);
    const m = await model(page);
    expect(Object.values(m.elements)[0]!.typeId).toBe(t!.id);
  });
});
