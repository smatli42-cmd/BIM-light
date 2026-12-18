// Prohlížečové testy: ovládání uložených pohledů jako v Revitu (návrh ovládání pohledů, body 1–5;
// scéna ?ukazka=pohledy-ovladani). Klikem jako uživatel: nový pohled z okna se otevře
// a úpravy jdou do něj, info box ukáže uložený pohled a vrátí do pracovního okna, klik otevře, ⋯ / pravé tlačítko Duplikovat,
// Přejmenovat, Smazat (u pohledu na výkresu se zeptá).
import { expect, test, type Page } from './base.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pohledy-ovladani');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('ct-views').click();
}

const row = (page: Page, name: string) => page.locator(`[data-testid="saved-view"][data-name="${name}"]`);
const names = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('view.list', {}) as { name: string }[]).map((v) => v.name));
const overrides = (page: Page, name: string) =>
  page.evaluate(
    (n) =>
      (window.__bim!.query('view.list', {}) as { name: string; overrides: number }[]).find(
        (v) => v.name === n,
      )!.overrides,
    name,
  );
const workingLocal = (page: Page) =>
  page.evaluate(() => JSON.stringify(Object.values(window.__bim!.model().views).filter((v) => !v.saved)));

test.describe('navrh-pohledy-ovladani: ovládání uložených pohledů', () => {
  test('navrh-pohledy-ovladani / 1, 2, 4, 5: nový pohled z okna se otevře, úprava jde do něj, zpět do pracovního okna', async ({
    page,
  }) => {
    await open(page);
    // Filtr je „Všechny sady“: oba pohledy scény (Projekt i Studie) jsou vidět.
    await expect(page.getByTestId('saved-view')).toHaveCount(2);
    await expect(page.getByTestId('infobox-sub')).not.toContainText('uložený pohled');
    // Pracovní okno poznáš v bublině otevřené záložky (revize rozhraní R2: „pracovní“ jen v bublině).
    await expect(
      page.getByTestId('window-tabs').locator('.lt-tab:has([aria-selected="true"])'),
    ).toHaveAttribute('title', /pracovní okno/);

    // 1. + Nový pohled z okna: pohled se otevře a název jde hned přepsat.
    await page.getByTestId('view-new-from-window').click();
    const rename = page.getByTestId('rename-view');
    await expect(rename).toBeFocused();
    await rename.fill('Pro statika');
    await rename.press('Enter');
    await expect(page.getByTestId('view-row-open').getByTestId('saved-view')).toHaveAttribute(
      'data-name',
      'Pro statika',
    );
    await expect(page.getByTestId('view-open-tag')).toHaveCount(1);
    await expect(page.getByTestId('infobox-sub')).toContainText('uložený pohled „Pro statika“');

    // Úprava zobrazení (skrýt Nábytek) jde do otevřeného pohledu, pracovní okno zůstane.
    const before = await workingLocal(page);
    await page.getByTestId('tab-layers').click();
    await page.getByTestId('layer-Nábytek').getByTestId('layer-eye').click();
    await page.getByTestId('layer-Nábytek').getByTestId('layer-mode-hidden').click();
    expect(await overrides(page, 'Pro statika')).toBe(1);
    expect(await workingLocal(page)).toBe(before);

    // 4–5. ← Pracovní okno (v info boxu): uložený pohled zmizí z hlavičky, záložka pracovního okna; klik v seznamu pohled zase otevře.
    await page.getByTestId('back-to-working').click();
    await expect(page.getByTestId('infobox-sub')).not.toContainText('uložený pohled');
    await page.getByTestId('tab-contents').click();
    await page.getByTestId('ct-views').click();
    await expect(page.getByTestId('view-row-open')).toHaveCount(0);
    await row(page, 'Pro statika').click();
    await expect(page.getByTestId('infobox-sub')).toContainText('uložený pohled „Pro statika“');
    await expect(page.getByTestId('view-row-open')).toHaveCount(1);
  });

  test('navrh-pohledy-ovladani / 3: pravé tlačítko a ⋯ – Duplikovat, Přejmenovat, Smazat; pohled na výkresu se zeptá', async ({
    page,
  }) => {
    await open(page);
    // Pravé tlačítko › Duplikovat: kopie „(2)“ se otevře, Esc ponechá název.
    await row(page, 'Studie 1.NP').click({ button: 'right' });
    await page.getByTestId('vm-duplicate').click();
    await page.getByTestId('rename-view').press('Escape');
    await expect(page.getByTestId('infobox-sub')).toContainText('uložený pohled „Studie 1.NP (2)“');

    // ⋯ › Přejmenovat.
    const more = (name: string) =>
      page
        .getByTestId('content-views')
        .locator('li.view-row', { has: row(page, name) })
        .getByTestId('view-more');
    await more('Studie 1.NP (2)').click();
    await page.getByTestId('vm-rename').click();
    await page.getByTestId('rename-view').fill('Kopie');
    await page.getByTestId('rename-view').press('Enter');
    expect(await names(page)).toContain('Kopie');

    // ⋯ › Smazat otevřený pohled: bez otázky, okno se vrátí do pracovního okna podlaží.
    await more('Kopie').click();
    await page.getByTestId('vm-delete').click();
    expect(await names(page)).not.toContain('Kopie');
    await expect(page.getByTestId('infobox-sub')).not.toContainText('uložený pohled');

    // Delete na pohledu, který je na výkresu: zeptá se; Zrušit ho nechá, OK smaže.
    await row(page, 'Výkres 1.NP').click();
    page.once('dialog', (d) => d.dismiss());
    await row(page, 'Výkres 1.NP').press('Delete');
    expect(await names(page)).toContain('Výkres 1.NP');
    page.once('dialog', (d) => d.accept());
    await row(page, 'Výkres 1.NP').press('Delete');
    expect(await names(page)).toEqual(['Studie 1.NP']);
    // Delete smazal pohled, ne prvky výkresu.
    expect(await page.evaluate(() => Object.keys(window.__bim!.model().elements).length)).toBeGreaterThan(0);
  });
});
