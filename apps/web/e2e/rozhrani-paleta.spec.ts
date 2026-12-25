// Prohlížečový test: revize rozhraní R3 – paleta C podle schválené makety: skupiny,
// sbalení zespodu v nízkém okně, Nábytek v paletě, stejná paleta na výkrese, v razítku a v Editoru 2D.
import { expect, test, type Page } from './base.ts';
import { openGroup } from './rozhrani-helpers.ts';

const T = 'navrh-revize-rozhrani R3';

async function start(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('./?ukazka=paleta-c');
  await page.waitForFunction(() => !!window.__bim);
}

const levels = (page: Page) => page.getByTestId('palette').getAttribute('data-levels');

test(`${T}: v nízkém okně se zespodu slučují příbuzné nástroje jako v maketě`, async ({ page }) => {
  await start(page, 1366, 768);
  await expect.poll(() => levels(page)).toBe('111');
  await expect(page.getByTestId('pal-group-model')).toBeVisible();
  await expect(page.getByTestId('tool-wall')).toBeVisible();
  await page.setViewportSize({ width: 1366, height: 650 });
  await expect.poll(() => levels(page)).toBe('112');
  await page.setViewportSize({ width: 1920, height: 1000 });
  await expect.poll(() => levels(page)).toBe('001');
  // Prostup základem (Z3) přidal řádek: všechny nástroje najednou až od výšky asi 1 120 px.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(() => levels(page)).toBe('001');
  await page.setViewportSize({ width: 1920, height: 1160 });
  await expect.poll(() => levels(page)).toBe('000');
});

test(`${T}: klik na sloučenou Kótu zapne kótu a nabídne příbuzné kóty`, async ({ page }) => {
  await start(page, 1366, 768);
  await page.getByTestId('pal-dim').click();
  await expect(page.getByTestId('pal-dim')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('tool-levelDim').click();
  await page.getByTestId('pal-dim').click();
  await expect(page.getByTestId('tool-levelDim')).toHaveAttribute('aria-pressed', 'true');
});

test(`${T}: Nábytek je v paletě, ne v horní liště; Předmět nabídne Knihovnu nábytku`, async ({ page }) => {
  await start(page, 1366, 768);
  await expect(page.getByTestId('furniture-menu')).toHaveCount(0);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByTestId('pal-tool-item').click();
  await expect(page.getByTestId('pal-furniture-lib')).toBeVisible();
  await page.keyboard.press('Escape');
  // V nízkém okně je Nábytek jedna ikona a nabídka má všechno pohromadě.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByTestId('pal-furniture').click();
  await expect(page.getByTestId('tool-cabinet')).toBeVisible();
  await page.getByTestId('pal-furniture-lib').click();
  await expect(page.getByTestId('furniture-menu-list')).toBeVisible();
  await expect(page.getByTestId('furniture-new-cabinet')).toBeVisible();
});

test(`${T}: výkres a razítko mají tutéž paletu, lišty v papíru zmizí`, async ({ page }) => {
  await start(page, 1700, 1000);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText('S.01');
  await expect(page.getByTestId('pal-group-sheet')).toBeVisible();
  await expect(page.getByTestId('sheet-tools')).toHaveCount(0);
  await openGroup(page, 'raz');
  await page.getByTestId('sheet-title-block-edit').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  const tools = page.getByTestId('title-block-tools');
  await expect(tools).toHaveClass(/cpal/);
  await expect(page.locator('.workspace [data-testid=title-block-tools]')).toHaveCount(0);
  await page.getByTestId('title-block-tool-field').click();
  await expect(page.getByTestId('title-block-tool-field')).toHaveAttribute('aria-pressed', 'true');
});

test(`${T}: Editor 2D má paletu se skupinami Kreslit, Popsat a Upravit`, async ({ page }) => {
  await start(page, 1700, 1000);
  await page.getByTestId('tab-library2d').click();
  await page.getByTestId('library2d-new').click();
  await expect(page.getByTestId('editor2d-palette')).toHaveClass(/cpal/);
  for (const g of ['draw', 'note', 'edit']) await expect(page.getByTestId(`pal-group-${g}`)).toBeVisible();
  await page.getByTestId('editor2d-tool-draftLine').click();
  await expect(page.getByTestId('editor2d-tool-draftLine')).toHaveAttribute('aria-pressed', 'true');
});

test(`${T}: sloučená Kóta ukáže zapnutou kótu 2D z nabídky a klik ji nepřepne`, async ({ page }) => {
  await start(page, 1366, 650);
  await page.getByTestId('pal-dim').click();
  await page.getByTestId('tool-draftDimAligned').click();
  await expect(page.getByTestId('pal-dim')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('pal-dim').click();
  await expect(page.getByTestId('tool-draftDimAligned')).toHaveAttribute('aria-pressed', 'true');
});

/** Položky otevřené nabídky palety, na které nejde kliknout (mimo okno nebo zakryté). */
const unreachable = (page: Page, scope: string) =>
  page.locator(scope).evaluateAll((all) =>
    all
      .filter((b) => {
        const r = b.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top < 0 || r.bottom > innerHeight || !hit || !b.contains(hit);
      })
      .map((b) => b.getAttribute('data-testid')),
  );

for (const size of ['medium', 'large', 'xlarge'])
  test(`${T}: na 1366 × 768 jsou všechny nástroje palety i nabídek dosažitelné (rozhraní ${size})`, async ({
    page,
  }) => {
    await page.addInitScript((v) => localStorage.setItem('bim-light.ui', JSON.stringify({ size: v })), size);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('./?ukazka=paleta-c');
    await page.waitForFunction(() => !!window.__bim);
    await expect.poll(() => levels(page)).not.toBe('000');
    expect(await unreachable(page, '[data-testid=palette] .cpal-b')).toEqual([]);
    const families = page.locator('[data-testid=palette] .cpal-fam > .dropdown > button');
    for (let i = 0; i < (await families.count()); i++) {
      await families.nth(i).click();
      const items = '[data-testid=palette] .dropdown-menu button';
      await expect(page.locator(items).first()).toBeVisible();
      expect(await unreachable(page, items)).toEqual([]);
      await families.nth(i).click();
      await expect(page.locator(items)).toHaveCount(0);
    }
  });
