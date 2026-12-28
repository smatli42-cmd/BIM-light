// Prohlížečové testy: okno Editor typů → Desky (nosné desky a podlahy), úprava skladby desky přes
// příkazy slabType.* (scéna ?ukazka=typy-desek).
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const slabTypes = async (page: Page) => Object.values((await model(page)).slabTypes);
const typeId = async (page: Page, name: string) => (await slabTypes(page)).find((t) => t.name === name)?.id;
const thickness = (page: Page, name: string) =>
  page.evaluate((n) => {
    const m = window.__bim!.model();
    const t = Object.values(m.slabTypes).find((x) => x.name === n);
    const c = t && m.compositions[t.compositionId];
    return c ? c.layers.reduce((s, l) => s + l.thickness, 0) : null;
  }, name);

async function openSlabs(page: Page, name: string) {
  await page.goto('./?ukazka=typy-desek');
  await expect.poll(() => typeId(page, 'ŽB strop 200')).toBeTruthy();
  await openTypeEditor(page);
  await page.getByTestId('type-kind-slabs').click();
  await page.getByTestId('type-search').fill(name);
  await rows(page).first().click();
}
const rows = (page: Page) => page.getByTestId('type-editor-dialog').locator('.fp-type');
async function fill(page: Page, testid: string, v: string) {
  await page.getByTestId(testid).fill(v);
  await page.getByTestId(testid).press('Enter');
}

test.describe('editor typů desek', () => {
  test('seznam po funkcích, náhled řezu, vrstvy: tloušťka, přidat, přesun, smazání', async ({ page }) => {
    await openSlabs(page, '');
    const list = page.getByTestId('type-editor-dialog').locator('.ts-list-scroll');
    for (const text of ['Nosné desky', 'ŽB strop 200', 'Podlahy', 'Podlaha dlažba 160'])
      await expect(list).toContainText(text);
    await page.getByTestId('type-search').fill('dlažba');
    await expect(list).not.toContainText('ŽB strop');
    await rows(page).first().click();
    const total = page.getByTestId('layer-total');
    await expect(total).toContainText('160 mm');
    await expect(page.getByTestId('type-preview')).toBeVisible();
    // Vrstva 1 (odspodu) = anhydrit 50 → 70: deska zesílí.
    await fill(page, 'tl-l1', '70');
    await expect(total).toContainText('180 mm');
    expect(await thickness(page, 'Podlaha dlažba 160')).toBe(180);
    await page.getByTestId('layer-add').click();
    await expect(total).toContainText('190 mm');
    // Nová vrstva je vybraná; šipka dolů ji posune a zůstane vybraná.
    const selected = page.locator('[data-testid^=layer-row-].on');
    const before = await selected.getAttribute('data-testid');
    await page.getByTestId('layer-down').click();
    await expect(selected).not.toHaveAttribute('data-testid', before!);
    await page.getByTestId('layer-remove').click();
    await expect(total).toContainText('180 mm');
    // Původní typ (sdílí jen svou skladbu) se nezměnil.
    expect(await thickness(page, 'Podlaha anhydrit 150')).toBe(150);
  });

  test('duplikovat (vlastní skladba), přejmenovat, smazat; použitý typ jen s náhradou', async ({ page }) => {
    await openSlabs(page, 'ŽB strop 200');
    await expect(page.getByTestId('type-use')).toContainText('1 kus v projektu');
    await page.getByTestId('type-more').click();
    await expect(page.getByTestId('type-replace')).toContainText('1 kus');
    await expect(page.getByTestId('type-delete')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByTestId('window-type-duplicate').click();
    await expect(page.getByTestId('type-name')).toHaveValue('ŽB strop 200 – kopie');
    await fill(page, 'type-name', 'ŽB strop 180');
    await expect.poll(() => typeId(page, 'ŽB strop 180')).toBeTruthy();
    await fill(page, 'tl-l1', '180');
    await expect(page.getByTestId('layer-total')).toContainText('190 mm');
    expect(await thickness(page, 'ŽB strop 200')).toBe(210);
    await page.getByTestId('type-delete-unused').click();
    await expect.poll(() => typeId(page, 'ŽB strop 180')).toBeUndefined();
  });
});
